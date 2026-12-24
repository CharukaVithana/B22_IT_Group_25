"""
Cloud Run Auto-Wake Webhook Proxy for Ephemeral Jenkins on GCP.

Receives GitHub push webhooks, verifies X-Hub-Signature-256, checks the GCP
Spot Price Guard synchronously, returns 202 Accepted immediately (to stay
within GitHub's 10-second webhook timeout), and asynchronously starts the
stopped Jenkins VM, waits for Jenkins :8080, and forwards the webhook payload.
"""

import hashlib
import hmac
import json
import logging
import os
import threading
import time
import urllib.error
import urllib.parse
import urllib.request

from flask import Flask, jsonify, request

logging.basicConfig(level=logging.INFO)
logger = logging.getLogger("wake-proxy")

app = Flask(__name__)

PROJECT_ID = os.environ["GCP_PROJECT_ID"]
ZONE = os.environ.get("GCP_ZONE", "us-west4-b")
REGION = os.environ.get("GCP_REGION", "us-west4")
INSTANCE_NAME = os.environ.get("JENKINS_INSTANCE_NAME", "jenkins-ci-vm")
MACHINE_TYPE = os.environ.get("JENKINS_MACHINE_TYPE", "e2-standard-2")
MAX_HOURLY_USD = float(os.environ.get("MAX_HOURLY_USD", "0.05"))
WEBHOOK_SECRET = os.environ.get("GITHUB_WEBHOOK_SECRET", "")
BOOT_TIMEOUT_SECONDS = int(os.environ.get("BOOT_TIMEOUT_SECONDS", "180"))
PRICE_CACHE_TTL_SECONDS = int(os.environ.get("PRICE_CACHE_TTL_SECONDS", "900"))

COMPUTE_ENGINE_SERVICE_ID = "6F81-5844-456A"
MACHINE_SPECS = {
    "e2-medium": (1, 4),
    "e2-standard-2": (2, 8),
    "e2-standard-4": (4, 16),
}

_PRICE_CACHE = {}
_PRICE_CACHE_LOCK = threading.Lock()


def get_gcp_token(timeout: float = 5.0) -> str:
    req = urllib.request.Request(
        "http://metadata.google.internal/computeMetadata/v1/instance/service-accounts/default/token",
        headers={"Metadata-Flavor": "Google"},
    )
    with urllib.request.urlopen(req, timeout=timeout) as resp:
        return json.loads(resp.read().decode())["access_token"]


def verify_github_signature(payload: bytes, signature_header: str) -> bool:
    if not WEBHOOK_SECRET:
        return False
    if not signature_header or not signature_header.startswith("sha256="):
        return False
    expected = "sha256=" + hmac.new(
        WEBHOOK_SECRET.encode("utf-8"), payload, hashlib.sha256
    ).hexdigest()
    return hmac.compare_digest(expected, signature_header)


def check_vm_price(token: str, use_spot: bool, deadline: float) -> dict:
    cache_key = (REGION, MACHINE_TYPE, use_spot)
    now = time.time()
    with _PRICE_CACHE_LOCK:
        cached = _PRICE_CACHE.get(cache_key)
        if cached and now - cached[0] < PRICE_CACHE_TTL_SECONDS:
            return cached[1]

    vcpus, ram_gb = MACHINE_SPECS.get(MACHINE_TYPE, (2, 8))
    usage_type = "Preemptible" if use_spot else "OnDemand"
    cpu_rate = None
    ram_rate = None
    page_token = None

    while cpu_rate is None or ram_rate is None:
        remaining = deadline - time.time()
        if remaining <= 0.5:
            raise TimeoutError("Price Guard check exceeded webhook deadline")
        params = {"currencyCode": "USD", "pageSize": "5000"}
        if page_token:
            params["pageToken"] = page_token
        url = (
            f"https://cloudbilling.googleapis.com/v1/services/{COMPUTE_ENGINE_SERVICE_ID}/skus?"
            + urllib.parse.urlencode(params)
        )
        req = urllib.request.Request(url, headers={"Authorization": f"Bearer {token}"})
        with urllib.request.urlopen(req, timeout=min(4.0, remaining)) as resp:
            data = json.loads(resp.read().decode())

        for sku in data.get("skus", []):
            cat = sku.get("category", {})
            if cat.get("resourceFamily") != "Compute" or cat.get("usageType") != usage_type:
                continue
            if REGION not in sku.get("serviceRegions", []):
                continue
            desc = sku.get("description", "")
            if "E2 Instance" not in desc or any(x in desc for x in ("Custom", "Sole Tenancy", "Commitment")):
                continue
            tiered = sku.get("pricingInfo", [{}])[0].get("pricingExpression", {}).get("tieredRates", [])
            if not tiered:
                continue
            unit_price = tiered[-1].get("unitPrice", {})
            price = float(unit_price.get("units", 0)) + float(unit_price.get("nanos", 0)) / 1e9
            if "Core" in desc and cpu_rate is None:
                cpu_rate = price
            elif "Ram" in desc and ram_rate is None:
                ram_rate = price

        page_token = data.get("nextPageToken")
        if not page_token:
            break

    if cpu_rate is None or ram_rate is None:
        raise RuntimeError(f"Could not resolve {usage_type} pricing for {MACHINE_TYPE} in {REGION}")

    hourly = round((vcpus * cpu_rate) + (ram_gb * ram_rate), 4)
    result = {
        "provisioning": "SPOT" if use_spot else "STANDARD",
        "hourly_usd": hourly,
        "seven_day_usd": round(hourly * 24 * 7, 2),
    }
    with _PRICE_CACHE_LOCK:
        _PRICE_CACHE[cache_key] = (time.time(), result)
    return result


def gce_request(method: str, path: str, token: str, timeout: float = 15.0) -> dict:
    url = f"https://compute.googleapis.com/compute/v1/projects/{PROJECT_ID}/zones/{ZONE}/instances/{INSTANCE_NAME}{path}"
    req = urllib.request.Request(
        url,
        method=method,
        headers={"Authorization": f"Bearer {token}", "Content-Type": "application/json"},
    )
    with urllib.request.urlopen(req, timeout=timeout) as resp:
        return json.loads(resp.read().decode())


def wait_for_jenkins(ip: str, timeout_s: int) -> bool:
    deadline = time.time() + timeout_s
    url = f"http://{ip}:8080/login"
    while time.time() < deadline:
        try:
            with urllib.request.urlopen(url, timeout=5) as resp:
                if resp.status < 500:
                    return True
        except urllib.error.HTTPError as exc:
            if exc.code < 500:
                return True
        except Exception:
            pass
        time.sleep(5)
    return False


def wake_and_forward(raw_body: bytes, forward_headers: dict) -> None:
    try:
        token = get_gcp_token()
        instance = gce_request("GET", "", token)
        status = instance.get("status", "UNKNOWN")

        # If VM is currently stopping, wait for it to finish stopping first
        if status == "STOPPING":
            stop_deadline = time.time() + 60
            while time.time() < stop_deadline:
                time.sleep(3)
                instance = gce_request("GET", "", token)
                status = instance.get("status", "UNKNOWN")
                if status != "STOPPING":
                    break
            if status == "STOPPING":
                logger.error("Jenkins VM is still STOPPING after 60s; aborting wake.")
                return

        if status in ("TERMINATED", "STOPPED"):
            logger.info("Starting Jenkins VM (current status: %s)...", status)
            gce_request("POST", "/start", token)
            status = "PROVISIONING"

        if status != "RUNNING":
            logger.info("Waiting for Jenkins VM to reach RUNNING (current status: %s)...", status)
            deadline = time.time() + 90
            while time.time() < deadline:
                instance = gce_request("GET", "", token)
                status = instance.get("status", "UNKNOWN")
                if status == "RUNNING":
                    break
                time.sleep(3)
            if status != "RUNNING":
                logger.error("Jenkins VM did not reach RUNNING (last status: %s).", status)
                return

        nat_ip = (
            instance.get("networkInterfaces", [{}])[0]
            .get("accessConfigs", [{}])[0]
            .get("natIP")
        )
        if not nat_ip:
            logger.error("Jenkins VM has no external IP.")
            return

        if not wait_for_jenkins(nat_ip, BOOT_TIMEOUT_SECONDS):
            logger.error("Timed out waiting for Jenkins at http://%s:8080", nat_ip)
            return

        fwd_req = urllib.request.Request(
            f"http://{nat_ip}:8080/github-webhook/",
            data=raw_body,
            headers=forward_headers,
            method="POST",
        )
        with urllib.request.urlopen(fwd_req, timeout=15) as resp:
            logger.info("Forwarded webhook to Jenkins (%s), status=%s", nat_ip, resp.status)
    except Exception as exc:
        logger.exception("Async wake_and_forward failed: %s", exc)


@app.route("/health", methods=["GET"])
def health():
    return jsonify({"status": "ok"}), 200


@app.route("/webhook", methods=["POST"])
def github_webhook():
    raw_body = request.get_data()
    sig = request.headers.get("X-Hub-Signature-256", "")
    if not verify_github_signature(raw_body, sig):
        return jsonify({"error": "Invalid webhook signature"}), 401

    try:
        webhook_deadline = time.time() + 8.0
        token = get_gcp_token(timeout=min(3.0, max(0.5, webhook_deadline - time.time())))
        remaining = webhook_deadline - time.time()
        if remaining <= 0.5:
            raise TimeoutError("Webhook deadline exceeded before Compute check")
        instance = gce_request("GET", "", token, timeout=min(4.0, remaining))
        provisioning_model = instance.get("scheduling", {}).get("provisioningModel", "SPOT")
        use_spot = provisioning_model != "STANDARD"
        pricing = check_vm_price(token, use_spot=use_spot, deadline=webhook_deadline)
    except Exception as exc:
        return jsonify({"error": f"Price Guard check failed: {exc}"}), 503

    if pricing["hourly_usd"] > MAX_HOURLY_USD:
        return jsonify({
            "error": "Blocked by Spot Price Guard",
            "hourly_usd": pricing["hourly_usd"],
            "seven_day_usd": pricing["seven_day_usd"],
            "max_hourly_usd": MAX_HOURLY_USD,
        }), 402

    forward_headers = {
        "Content-Type": request.headers.get("Content-Type", "application/json"),
        "X-GitHub-Event": request.headers.get("X-GitHub-Event", "push"),
        "X-GitHub-Delivery": request.headers.get("X-GitHub-Delivery", ""),
        "X-Hub-Signature-256": sig,
    }

    # Return 202 immediately so GitHub's 10s webhook timeout is never exceeded
    threading.Thread(
        target=wake_and_forward,
        args=(raw_body, forward_headers),
        daemon=False,
    ).start()

    return jsonify({
        "status": "accepted",
        "message": "Price Guard passed; waking Jenkins VM and forwarding webhook asynchronously.",
        "pricing": pricing,
    }), 202


if __name__ == "__main__":
    port = int(os.environ.get("PORT", "8080"))
    app.run(host="0.0.0.0", port=port)
