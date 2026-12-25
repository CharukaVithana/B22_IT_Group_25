#!/usr/bin/env python3
"""
GCP Spot / On-Demand Price Guard.

Queries the GCP Cloud Billing Catalog API for Compute Engine e2-standard-2
(or specified vCPU/RAM) SKUs in a given region, computes 1-hour and 7-day
continuous cost estimates, and exits non-zero if the hourly cost exceeds
MAX_HOURLY_USD (unless --emergency-override is set).
"""

import argparse
import json
import os
import sys
import time
import urllib.error
import urllib.request
import urllib.parse

COMPUTE_ENGINE_SERVICE_ID = "6F81-5844-456A"

MACHINE_SPECS = {
    "e2-medium": (1, 4),
    "e2-standard-2": (2, 8),
    "e2-standard-4": (4, 16),
}

# Published baseline E2 rates by region (fallback only if Billing Catalog API returns 429)
# Values: {region: {use_spot: (vCPU/hr, RAM GB/hr)}}
FALLBACK_E2_RATES = {
    "us-central1": {
        True: (0.00654, 0.000877),
        False: (0.02181, 0.002923),
    },
    "us-west4": {
        True: (0.00720, 0.000965),
        False: (0.02399, 0.003216),
    },
}


def get_access_token() -> str:
    """Obtain an OAuth2 access token from env or GCP metadata server."""
    token = os.environ.get("GCP_ACCESS_TOKEN")
    if token:
        return token.strip()
    req = urllib.request.Request(
        "http://metadata.google.internal/computeMetadata/v1/instance/service-accounts/default/token",
        headers={"Metadata-Flavor": "Google"},
    )
    with urllib.request.urlopen(req, timeout=5) as resp:
        return json.loads(resp.read().decode())["access_token"]


def fetch_e2_hourly_price(region: str, machine_type: str, use_spot: bool) -> dict:
    """Fetch live vCPU and RAM hourly prices from GCP Cloud Billing Catalog API."""
    if machine_type not in MACHINE_SPECS:
        raise ValueError(f"Unsupported machine_type '{machine_type}'. Supported: {list(MACHINE_SPECS)}")

    vcpus, ram_gb = MACHINE_SPECS[machine_type]
    token = get_access_token()
    usage_type = "Preemptible" if use_spot else "OnDemand"

    cpu_rate = None
    ram_rate = None
    page_token = None
    source = "gcp-billing-catalog-api"
    headers = {"Authorization": f"Bearer {token}"}
    project_id = os.environ.get("GCP_PROJECT_ID", "").strip()
    if project_id:
        headers["X-Goog-User-Project"] = project_id

    try:
        while cpu_rate is None or ram_rate is None:
            params = {"currencyCode": "USD", "pageSize": "5000"}
            if page_token:
                params["pageToken"] = page_token
            url = (
                f"https://cloudbilling.googleapis.com/v1/services/{COMPUTE_ENGINE_SERVICE_ID}/skus?"
                + urllib.parse.urlencode(params)
            )
            data = None
            for attempt in range(3):
                req = urllib.request.Request(url, headers=headers)
                try:
                    with urllib.request.urlopen(req, timeout=15) as resp:
                        data = json.loads(resp.read().decode())
                    break
                except urllib.error.HTTPError as exc:
                    if exc.code == 429 and attempt < 2:
                        time.sleep(2 ** (attempt + 1))
                        continue
                    raise

            for sku in data.get("skus", []):
                cat = sku.get("category", {})
                if cat.get("resourceFamily") != "Compute":
                    continue
                if cat.get("usageType") != usage_type:
                    continue
                if region not in sku.get("serviceRegions", []):
                    continue

                desc = sku.get("description", "")
                if "E2 Instance" not in desc:
                    continue
                if any(excl in desc for excl in ("Custom", "Sole Tenancy", "Commitment")):
                    continue

                pricing_info = sku.get("pricingInfo", [])
                if not pricing_info:
                    continue
                tiered = pricing_info[0].get("pricingExpression", {}).get("tieredRates", [])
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
        if exc.code == 429:
            region_rates = FALLBACK_E2_RATES.get(region)
            if not region_rates:
                raise RuntimeError(
                    f"GCP Billing Catalog API rate-limited (429) and no fallback rates are configured for region '{region}'."
                ) from exc
            print(
                f"WARNING: GCP Billing Catalog API rate-limited (429); using published {region} E2 baseline rates.",
                file=sys.stderr,
            )
            cpu_rate, ram_rate = region_rates[use_spot]
            source = "published-baseline-fallback"
        else:
            raise

    if cpu_rate is None or ram_rate is None:
        raise RuntimeError(
            f"Could not find {usage_type} E2 pricing SKUs for region '{region}' "
            f"(cpu_rate={cpu_rate}, ram_rate={ram_rate})."
        )

    hourly_cost = (vcpus * cpu_rate) + (ram_gb * ram_rate)
    return {
        "source": source,
        "region": region,
        "machine_type": machine_type,
        "provisioning": "SPOT" if use_spot else "ON_DEMAND",
        "vcpus": vcpus,
        "ram_gb": ram_gb,
        "cpu_rate_usd": round(cpu_rate, 6),
        "ram_rate_usd": round(ram_rate, 6),
        "hourly_usd": round(hourly_cost, 4),
        "seven_day_usd": round(hourly_cost * 24 * 7, 2),
    }


def main() -> int:
    parser = argparse.ArgumentParser(description="GCP Spot/On-Demand Price Guard")
    parser.add_argument("--region", default="us-west4")
    parser.add_argument("--machine-type", default="e2-standard-2")
    parser.add_argument("--on-demand", action="store_true", help="Check On-Demand instead of Spot price")
    parser.add_argument("--max-hourly-usd", type=float, default=float(os.environ.get("MAX_HOURLY_USD", "0.05")))
    parser.add_argument("--emergency-override", action="store_true", help="Allow launch even if above cap")
    parser.add_argument("--reason", default="", help="Optional reason for emergency override")
    args = parser.parse_args()

    result = fetch_e2_hourly_price(args.region, args.machine_type, use_spot=not args.on_demand)
    print(json.dumps(result, indent=2))

    hourly = result["hourly_usd"]
    seven_day = result["seven_day_usd"]

    if hourly > args.max_hourly_usd:
        msg = (
            f"PRICE GUARD ALERT: {result['provisioning']} {args.machine_type} in {args.region} "
            f"costs ${hourly:.4f}/hr (${seven_day:.2f} for 7 days continuous), "
            f"which exceeds the cap of ${args.max_hourly_usd:.4f}/hr."
        )
        if args.emergency_override:
            print(f"WARNING [EMERGENCY OVERRIDE]: {msg}", file=sys.stderr)
            if args.reason:
                print(f"Override reason: {args.reason}", file=sys.stderr)
            return 0
        print(f"BLOCKED: {msg}", file=sys.stderr)
        return 2

    print(
        f"OK: {result['provisioning']} {args.machine_type} in {args.region} is "
        f"${hourly:.4f}/hr (${seven_day:.2f}/7d) <= cap ${args.max_hourly_usd:.4f}/hr."
    )
    return 0


if __name__ == "__main__":
    sys.exit(main())
