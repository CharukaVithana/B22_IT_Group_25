# Ephemeral Jenkins Infrastructure on GCP

This directory manages a low-cost, ephemeral **Jenkins** server on Google Cloud Platform (`e2-standard-2` Spot VM in `us-west4-b`) designed to stay well within a **$10/month budget**.

- **GitHub Actions** is used **only** for Terraform infrastructure deployment and VM start/stop/status control.
- **All test suites** (Cypress UI + Cucumber/RestAssured API) run **100% on Jenkins** via `Jenkinsfile`.

---

## Architecture Diagram

<p align="center">
  <img src="./docs/architecture.svg" alt="Ephemeral Jenkins Infrastructure on GCP Architecture Diagram" width="100%" />
</p>

---

## VM Lifecycle & Auto-Wake Flow

<p align="center">
  <img src="./docs/lifecycle-flow.svg" alt="VM Lifecycle and Auto-Wake Flow Diagram" width="100%" />
</p>

---

## Infrastructure Components & Cost Controls

| Component | Configuration | Purpose | Cost Behavior |
| :--- | :--- | :--- | :--- |
| **Compute VM** (`jenkins-ci-vm`) | `e2-standard-2` (2 vCPU, 8 GB RAM), Debian 12, **Spot** | Hosts Docker + Jenkins CI server | ~$0.02/hr running, **$0/hr** when stopped |
| **Persistent Data Disk** (`jenkins-data-disk`) | `30 GB` `pd-standard`, `prevent_destroy = true` | Mounted at `/var/lib/jenkins`; preserves jobs, plugins, and credentials across stops and Spot/On-Demand swaps | ~$1.20/month |
| **Boot Disk** | `20 GB` `pd-standard` | OS, Docker, and systemd idle watchdog | ~$0.80/month |
| **External IP** | Ephemeral | Avoids idle static IP charges | $0 when stopped |
| **Firewall Rules** | `allow-jenkins-8080` (TCP 8080), `allow-jenkins-iap-ssh` (TCP 22 via IAP `35.235.240.0/20`) | Exposes Jenkins UI/webhooks; blocks public SSH | Free |
| **Cloud Run Wake Proxy** (`infra/wake-proxy/`) | Flask container, `jenkins-wake-proxy-sa` | Verifies GitHub webhook HMAC, checks Spot price, wakes VM, forwards payload | Scale-to-zero (Free tier) |
| **Price Guard** (`infra/scripts/price_guard.py`) | Default cap `$0.05/hr` | Blocks VM start if Spot price spikes (unless `emergency_override = true`) | Free |
| **Idle Watchdog** (`startup.sh`) | Systemd timer (`idle_shutdown_minutes = 20`) | Automatically stops VM after 20 minutes of inactivity | Prevents overnight spend |
| **Billing Budget** | `google_billing_budget` (`$10/month`) | Alerts at 50%, 80%, and 100% of monthly budget | Free |

---

## Directory Structure

```text
infra/
├── README.md                  # Architecture & operations documentation
├── docs/
│   ├── architecture.svg       # System architecture diagram
│   └── lifecycle-flow.svg     # VM lifecycle flow diagram
├── scripts/
│   ├── bootstrap_gcp.sh       # One-time GCP API, SA, and GCS state bucket setup
│   └── price_guard.py         # Live GCP Spot pricing check & cost estimator
├── terraform/
│   ├── main.tf                # VM, persistent disk, firewall, IAM, budget alert
│   ├── variables.tf           # Configurable region, machine type, Spot toggle, budget
│   ├── outputs.tf             # Instance IP, name, and disk outputs
│   └── startup.sh             # Boot script: mount disk, run Jenkins, install watchdog
└── wake-proxy/
    ├── Dockerfile             # Cloud Run container definition
    ├── main.py                # Signed GitHub webhook verifier + async VM wake proxy
    └── requirements.txt       # Python dependencies (Flask, Gunicorn)
```

---

## 1. One-Time GCP Bootstrap

1. Copy `.env.example` to `.env` (gitignored) and fill in your GCP Project ID, Billing Account ID, and GitHub repository (`GITHUB_REPO=owner/name`):
   ```bash
   cp .env.example .env
   ```
2. Run the idempotent bootstrap script (configures Workload Identity Federation — no JSON key needed):
   ```bash
   bash infra/scripts/bootstrap_gcp.sh
   ```
3. Add the 5 printed secrets to your GitHub repository (**Settings → Secrets and variables → Actions**):
   - `GCP_PROJECT_ID`
   - `GCP_BILLING_ACCOUNT_ID`
   - `TF_STATE_BUCKET`
   - `GCP_WIF_PROVIDER`
   - `GCP_SA_EMAIL`
4. Optional secrets for auto-wake & Tailscale Funnel:
   - `GH_WEBHOOK_SECRET` (random HMAC secret, also set in GitHub Webhook settings)
   - `JENKINS_BASE_URL` (your Tailscale Funnel `https://` URL)
   - `TAILSCALE_AUTHKEY` (ephemeral reusable Tailscale auth key)
   - `JENKINS_WATCHDOG_USER` / `JENKINS_WATCHDOG_TOKEN` (authenticated idle watchdog)

---

## 2. Deploy Jenkins (First Time)

1. Go to **GitHub → Actions → Jenkins Infrastructure Deploy (Terraform)**.
2. Click **Run workflow**:
   - First run `action = plan` to review resources.
   - Then run `action = apply` (`use_spot = true`) to create the VM, separate 30 GB persistent disk (`jenkins-data-disk`), firewall rules, and $10/month budget alert.

---

## 3. First-Boot Jenkins Login & Unlock

Wait ~2 minutes after `apply` for Docker and Jenkins to start, then get the VM's current ephemeral IP from **Actions → Jenkins VM Control (`action = status`)** and open `http://<IP>:8080`.

Retrieve the one-time initial admin password over IAP SSH:
```bash
gcloud compute ssh jenkins-ci-vm --zone=us-west4-b --tunnel-through-iap \
  --command="sudo cat /var/lib/jenkins/secrets/initialAdminPassword"
```

Complete the setup wizard and create your admin user. Because `/var/lib/jenkins` lives on `jenkins-data-disk`, your login, plugins, and jobs persist across every stop/start and Spot/On-Demand swap.

### Optional: Authenticated Idle Watchdog
Once Jenkins is set up, you can create a read-only Jenkins API token and save it on the VM so the idle watchdog checks both busy executors and queued builds:
```bash
gcloud compute ssh jenkins-ci-vm --zone=us-west4-b --tunnel-through-iap --command='
  sudo tee /etc/jenkins-watchdog.env >/dev/null <<EOF
JENKINS_USER=your-admin-user
JENKINS_TOKEN=your-api-token
EOF
  sudo chmod 600 /etc/jenkins-watchdog.env
'
```

---

## 4. Daily Usage (Start / Stop / Price Guard / Fallback)

Go to **GitHub → Actions → Jenkins VM Control (Start / Stop / Status)**:
- **`start`:** Runs `infra/scripts/price_guard.py` (prints 1-hour & 7-day cost estimates and blocks if above `max_hourly_usd`, default `$0.05/hr`), starts the VM, and prints the live `http://<IP>:8080` URL in the job summary.
- **`emergency_override = true`:** Overrides the Price Guard cap (logs the cost warning + your `override_reason`).
- **`on_demand_fallback = true`:** If Spot capacity is exhausted (`ZONE_RESOURCE_POOL_EXHAUSTED`), switches only the VM to On-Demand (`use_spot = false`) while keeping `jenkins-data-disk` intact.
- **`stop` / `status`:** Manually stops the VM or prints its current status and URL.
- **Auto-shutdown:** The VM stops on the first watchdog check after **20 minutes** of inactivity. Checks start 10 minutes after boot and repeat every minute. Logged-in terminals, other running containers, established connections on port 8080, busy executors and queued builds reset the idle window. Recent job changes count from their modification time. Token usage and background log messages do not count.
- **Troubleshooting:** With credentials configured, a failed executor or queue check keeps the VM awake. Inspect `sudo journalctl -u jenkins-idle-watchdog.service -n 30` for the reason or elapsed idle time. An interactive SSH session itself counts as activity.
- **Local regression test:** Run `bash infra/scripts/test_jenkins_watchdog.sh` from the repository root with Terraform, Bash, jq and GNU utilities. The test substitutes a harmless marker for shutdown.
