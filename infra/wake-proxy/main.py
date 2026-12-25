"""
Cloud Run Auto-Wake Webhook Proxy for Ephemeral Jenkins on GCP.

Receives GitHub push webhooks, verifies X-Hub-Signature-256, checks the GCP
Spot Price Guard synchronously, enqueues a durable Cloud Task before returning
202 Accepted (to stay within GitHub's 10-second webhook timeout), and handles
the Cloud Task callback at /tasks/wake to start the stopped Jenkins VM, wait
for Jenkins :8080, and forward the webhook payload with automatic retries.
"""

import base64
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
CLOUD_TASKS_QUEUE = os.environ.get("CLOUD_TASKS_QUEUE", "jenkins-wake-queue")
WAKE_PROXY_URL = os.environ.get("WAKE_PROXY_URL", "").rstrip("/")
JENKINS_BASE_URL = os.environ.get("JENKINS_BASE_URL", "").rstrip("/")
BOOT_TIMEOUT_SECONDS = int(os.environ.get("BOOT_TIMEOUT_SECONDS", "150"))
PRICE_CACHE_TTL_SECONDS = int(os.environ.get("PRICE_CACHE_TTL_SECONDS", "900"))

COMPUTE_ENGINE_SERVICE_ID = "6F81-5844-456A"
MACHINE_SPECS = {
    "e2-medium": (1, 4),
    "e2-standard-2": (2, 8),
    "e2-standard-4": (4, 16),
}

# Region-specific baseline E2 rates (USD/hr per vCPU and per GiB RAM) used only if
# the Billing Catalog API times out or rate-limits (429) on a cold start.
FALLBACK_E2_RATES = {
    "us-west4": {
        "Preemptible": (0.007638, 0.001023),
        "OnDemand": (0.021811, 0.002923),
    },
    "us-central1": {
        "Preemptible": (0.007638, 0.001023),
        "OnDemand": (0.021811, 0.002923),
    },
}

_PRICE_CACHE = {}
_PRICE_CACHE_LOCK = threading.Lock()


def get_task_auth_token() -> str:
    if not WEBHOOK_SECRET:
        return ""
    return hmac.new(
        WEBHOOK_SECRET.encode("utf-8"), b"cloud-tasks-wake", hashlib.sha256
    ).hexdigest()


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

    if MACHINE_TYPE not in MACHINE_SPECS:
        raise ValueError(f"Unsupported machine type for Price Guard: {MACHINE_TYPE}")
    vcpus, ram_gb = MACHINE_SPECS[MACHINE_TYPE]
    usage_type = "Preemptible" if use_spot else "OnDemand"
    cpu_rate = None
    ram_rate = None
    page_token = None

    used_fallback = False
    try:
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
    except urllib.error.HTTPError as exc:
        if exc.code not in (429, 500, 502, 503, 504):
            raise
        fallback = FALLBACK_E2_RATES.get(REGION, {}).get(usage_type)
        if not fallback:
            raise
        logger.warning("Billing Catalog API HTTP %s; using %s %s fallback rates.", exc.code, REGION, usage_type)
        cpu_rate, ram_rate = fallback
        used_fallback = True
    except (TimeoutError, urllib.error.URLError) as exc:
        fallback = FALLBACK_E2_RATES.get(REGION, {}).get(usage_type)
        if not fallback:
            raise
        logger.warning("Billing Catalog API transient error (%s); using %s %s fallback rates.", exc, REGION, usage_type)
        cpu_rate, ram_rate = fallback
        used_fallback = True

    if cpu_rate is None or ram_rate is None:
        raise RuntimeError(f"Could not resolve {usage_type} pricing for {MACHINE_TYPE} in {REGION}")

    hourly = round((vcpus * cpu_rate) + (ram_gb * ram_rate), 4)
    result = {
        "provisioning": "SPOT" if use_spot else "STANDARD",
        "hourly_usd": hourly,
        "seven_day_usd": round(hourly * 24 * 7, 2),
    }
    if not used_fallback:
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


def enqueue_wake_task(
    token: str,
    target_url: str,
    raw_body: bytes,
    forward_headers: dict,
    timeout: float = 4.0,
) -> dict:
    """Enqueue a durable Cloud Task that calls POST /tasks/wake on this service."""
    envelope = json.dumps({
        "raw_body_b64": base64.b64encode(raw_body).decode("ascii"),
        "forward_headers": forward_headers,
    }).encode("utf-8")

    task_payload = {
        "task": {
            "httpRequest": {
                "httpMethod": "POST",
                "url": target_url,
                "headers": {
                    "Content-Type": "application/json",
                    "X-Wake-Task-Secret": get_task_auth_token(),
                },
                "body": base64.b64encode(envelope).decode("ascii"),
            },
            "dispatchDeadline": "300s",
        }
    }

    url = (
        f"https://cloudtasks.googleapis.com/v2/projects/{PROJECT_ID}"
        f"/locations/{REGION}/queues/{CLOUD_TASKS_QUEUE}/tasks"
    )
    req = urllib.request.Request(
        url,
        data=json.dumps(task_payload).encode("utf-8"),
        method="POST",
        headers={
            "Authorization": f"Bearer {token}",
            "Content-Type": "application/json",
        },
    )
    with urllib.request.urlopen(req, timeout=timeout) as resp:
        return json.loads(resp.read().decode())


def wait_for_jenkins(base_url: str, timeout_s: int) -> bool:
    deadline = time.time() + timeout_s
    url = f"{base_url}/login"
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
    if not JENKINS_BASE_URL or not JENKINS_BASE_URL.startswith("https://"):
        raise RuntimeError(
            "JENKINS_BASE_URL must be configured with an https:// endpoint (e.g. Tailscale Funnel URL)."
        )
    jenkins_base = JENKINS_BASE_URL

    token = get_gcp_token()
    instance = gce_request("GET", "", token)
    status = instance.get("status", "UNKNOWN")

    # If VM is currently stopping, wait for it to finish stopping first
    if status == "STOPPING":
        stop_deadline = time.time() + 45
        while time.time() < stop_deadline:
            time.sleep(3)
            instance = gce_request("GET", "", token)
            status = instance.get("status", "UNKNOWN")
            if status != "STOPPING":
                break
        if status == "STOPPING":
            raise RuntimeError("Jenkins VM is still STOPPING after 45s; will retry.")

    if status in ("TERMINATED", "STOPPED"):
        logger.info("Starting Jenkins VM (current status: %s)...", status)
        gce_request("POST", "/start", token)
        status = "PROVISIONING"

    if status != "RUNNING":
        logger.info("Waiting for Jenkins VM to reach RUNNING (current status: %s)...", status)
        deadline = time.time() + 75
        while time.time() < deadline:
            instance = gce_request("GET", "", token)
            status = instance.get("status", "UNKNOWN")
            if status == "RUNNING":
                break
            time.sleep(3)
        if status != "RUNNING":
            raise RuntimeError(f"Jenkins VM did not reach RUNNING (last status: {status}).")

    if not wait_for_jenkins(jenkins_base, BOOT_TIMEOUT_SECONDS):
        raise RuntimeError(f"Timed out waiting for Jenkins at {jenkins_base}")

    fwd_req = urllib.request.Request(
        f"{jenkins_base}/github-webhook/",
        data=raw_body,
        headers=forward_headers,
        method="POST",
    )
    with urllib.request.urlopen(fwd_req, timeout=15) as resp:
        logger.info("Forwarded webhook to Jenkins (%s), status=%s", jenkins_base, resp.status)


@app.route("/health", methods=["GET"])
def health():
    return jsonify({"status": "ok"}), 200


@app.route("/webhook", methods=["POST"])
def github_webhook():
    raw_body = request.get_data()
    sig = request.headers.get("X-Hub-Signature-256", "")
    if not verify_github_signature(raw_body, sig):
        return jsonify({"error": "Invalid webhook signature"}), 401

    if not JENKINS_BASE_URL or not JENKINS_BASE_URL.startswith("https://"):
        return jsonify({"error": "JENKINS_BASE_URL is not configured with an https:// endpoint"}), 503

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

    base_url = WAKE_PROXY_URL or request.url_root.rstrip("/")
    if base_url.startswith("http://") and not base_url.startswith("http://localhost") and not base_url.startswith("http://127.0.0.1"):
        base_url = "https://" + base_url[len("http://"):]
    target_url = f"{base_url}/tasks/wake"

    try:
        remaining = max(1.0, webhook_deadline - time.time())
        task = enqueue_wake_task(token, target_url, raw_body, forward_headers, timeout=min(4.0, remaining))
    except Exception as exc:
        logger.exception("Failed to enqueue Cloud Task: %s", exc)
        return jsonify({"error": f"Failed to enqueue wake task: {exc}"}), 503

    return jsonify({
        "status": "accepted",
        "message": "Price Guard passed; enqueued durable Cloud Task to wake Jenkins VM and forward webhook.",
        "task": task.get("name", ""),
        "pricing": pricing,
    }), 202


@app.route("/tasks/wake", methods=["POST"])
def handle_wake_task():
    expected = get_task_auth_token()
    provided = request.headers.get("X-Wake-Task-Secret", "")
    if not expected or not hmac.compare_digest(expected, provided):
        return jsonify({"error": "Unauthorized task caller"}), 401

    try:
        envelope = request.get_json(force=True)
        raw_body = base64.b64decode(envelope["raw_body_b64"])
        forward_headers = envelope["forward_headers"]
    except Exception as exc:
        logger.error("Malformed task payload: %s", exc)
        return jsonify({"error": "Malformed task payload"}), 400

    try:
        wake_and_forward(raw_body, forward_headers)
    except Exception as exc:
        logger.exception("Wake task failed (Cloud Tasks will retry): %s", exc)
        return jsonify({"error": str(exc)}), 500

    return jsonify({"status": "forwarded"}), 200


if __name__ == "__main__":
    port = int(os.environ.get("PORT", "8080"))
    app.run(host="0.0.0.0", port=port)
