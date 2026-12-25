#!/usr/bin/env bash
# Idempotent GCP bootstrap script for the ephemeral Jenkins infrastructure.
# Configures Workload Identity Federation (WIF) for GitHub Actions (no long-lived JSON keys).
#
# Usage:
#   1. Copy .env.example to .env and fill in GCP_PROJECT_ID, GCP_BILLING_ACCOUNT_ID, GITHUB_REPO, then run:
#        bash infra/scripts/bootstrap_gcp.sh
#   2. Or pass arguments directly:
#        bash infra/scripts/bootstrap_gcp.sh <PROJECT_ID> <BILLING_ACCOUNT_ID> <GITHUB_REPO> [REGION]
#      Example:
#        bash infra/scripts/bootstrap_gcp.sh my-proj 012345-6789AB-CDEF01 CharukaVithana/B22_IT_Group_25 us-west4

set -euo pipefail

if [ -f .env ]; then
  set -a
  # shellcheck disable=SC1091
  source .env
  set +a
fi

PROJECT_ID="${1:-${GCP_PROJECT_ID:-}}"
BILLING_ACCOUNT_ID="${2:-${GCP_BILLING_ACCOUNT_ID:-}}"
GITHUB_REPO="${3:-${GITHUB_REPO:-}}"
REGION="${4:-${GCP_REGION:-us-west4}}"

if [ -z "${PROJECT_ID}" ] || [ -z "${BILLING_ACCOUNT_ID}" ] || [ -z "${GITHUB_REPO}" ]; then
  echo "Usage: bash $0 <PROJECT_ID> <BILLING_ACCOUNT_ID> <GITHUB_REPO> [REGION]" >&2
  echo "Or set GCP_PROJECT_ID, GCP_BILLING_ACCOUNT_ID, and GITHUB_REPO in .env" >&2
  exit 1
fi

TF_STATE_BUCKET="${PROJECT_ID}-tfstate"
SA_NAME="github-actions-tf"
SA_EMAIL="${SA_NAME}@${PROJECT_ID}.iam.gserviceaccount.com"
WIF_POOL_ID="github-actions-pool"
WIF_PROVIDER_ID="github-actions-provider"

echo "==> Setting active project: ${PROJECT_ID}"
gcloud config set project "${PROJECT_ID}"
PROJECT_NUMBER=$(gcloud projects describe "${PROJECT_ID}" --format="value(projectNumber)")

echo "==> Enabling required GCP APIs..."
gcloud services enable \
  compute.googleapis.com \
  run.googleapis.com \
  artifactregistry.googleapis.com \
  secretmanager.googleapis.com \
  cloudbilling.googleapis.com \
  billingbudgets.googleapis.com \
  cloudresourcemanager.googleapis.com \
  iam.googleapis.com \
  iamcredentials.googleapis.com \
  cloudtasks.googleapis.com

echo "==> Ensuring Terraform state bucket exists: gs://${TF_STATE_BUCKET}"
if ! gcloud storage buckets describe "gs://${TF_STATE_BUCKET}" >/dev/null 2>&1; then
  gcloud storage buckets create "gs://${TF_STATE_BUCKET}" \
    --location="${REGION}" \
    --uniform-bucket-level-access
else
  echo "    Bucket already exists, skipping."
fi

echo "==> Ensuring Service Account exists: ${SA_EMAIL}"
if ! gcloud iam service-accounts describe "${SA_EMAIL}" >/dev/null 2>&1; then
  gcloud iam service-accounts create "${SA_NAME}" \
    --display-name="GitHub Actions Terraform & VM Control"
else
  echo "    Service account already exists, skipping."
fi

echo "==> Granting narrowly scoped project IAM roles to ${SA_EMAIL}..."
for ROLE in \
  roles/compute.admin \
  roles/run.admin \
  roles/artifactregistry.admin \
  roles/cloudtasks.admin \
  roles/secretmanager.admin \
  roles/iam.serviceAccountAdmin \
  roles/iam.serviceAccountUser \
  roles/serviceusage.serviceUsageConsumer \
  roles/storage.objectAdmin; do
  gcloud projects add-iam-policy-binding "${PROJECT_ID}" \
    --member="serviceAccount:${SA_EMAIL}" \
    --role="${ROLE}" \
    --quiet >/dev/null
done

echo "==> Granting billing.costsManager on billing account ${BILLING_ACCOUNT_ID}..."
gcloud billing accounts add-iam-policy-binding "${BILLING_ACCOUNT_ID}" \
  --member="serviceAccount:${SA_EMAIL}" \
  --role="roles/billing.costsManager" \
  --quiet >/dev/null

echo "==> Ensuring Workload Identity Pool exists: ${WIF_POOL_ID}"
if ! gcloud iam workload-identity-pools describe "${WIF_POOL_ID}" --location="global" >/dev/null 2>&1; then
  gcloud iam workload-identity-pools create "${WIF_POOL_ID}" \
    --location="global" \
    --display-name="GitHub Actions Pool"
else
  echo "    Pool already exists, skipping."
fi

echo "==> Ensuring Workload Identity Provider exists: ${WIF_PROVIDER_ID}"
if ! gcloud iam workload-identity-pools providers describe "${WIF_PROVIDER_ID}" \
  --location="global" \
  --workload-identity-pool="${WIF_POOL_ID}" >/dev/null 2>&1; then
  gcloud iam workload-identity-pools providers create-oidc "${WIF_PROVIDER_ID}" \
    --location="global" \
    --workload-identity-pool="${WIF_POOL_ID}" \
    --display-name="GitHub Actions OIDC Provider" \
    --issuer-uri="https://token.actions.githubusercontent.com" \
    --attribute-mapping="google.subject=assertion.sub,attribute.repository=assertion.repository" \
    --attribute-condition="assertion.repository == '${GITHUB_REPO}'"
else
  echo "    Provider already exists, skipping."
fi

echo "==> Binding GitHub repo ${GITHUB_REPO} to ${SA_EMAIL} via WIF..."
gcloud iam service-accounts add-iam-policy-binding "${SA_EMAIL}" \
  --role="roles/iam.workloadIdentityUser" \
  --member="principalSet://iam.googleapis.com/projects/${PROJECT_NUMBER}/locations/global/workloadIdentityPools/${WIF_POOL_ID}/attribute.repository/${GITHUB_REPO}" \
  --quiet >/dev/null

WIF_PROVIDER_FULL="projects/${PROJECT_NUMBER}/locations/global/workloadIdentityPools/${WIF_POOL_ID}/providers/${WIF_PROVIDER_ID}"

cat <<EOF

====================================================================
Bootstrap complete! (Workload Identity Federation — no JSON key needed)

Add these 5 secrets to your GitHub repository
(Settings -> Secrets and variables -> Actions -> New repository secret):

  1. GCP_PROJECT_ID         = ${PROJECT_ID}
  2. GCP_BILLING_ACCOUNT_ID = ${BILLING_ACCOUNT_ID}
  3. TF_STATE_BUCKET        = ${TF_STATE_BUCKET}
  4. GCP_WIF_PROVIDER       = ${WIF_PROVIDER_FULL}
  5. GCP_SA_EMAIL           = ${SA_EMAIL}

Optional secrets for full auto-wake + Tailscale Funnel:
  - GH_WEBHOOK_SECRET       (random string, also set in GitHub Webhook settings)
  - JENKINS_BASE_URL        (HTTPS base URL for Jenkins webhook forwarding)
  - TAILSCALE_AUTHKEY       (ephemeral reusable Tailscale auth key)
  - JENKINS_WATCHDOG_USER   (Jenkins username for idle watchdog)
  - JENKINS_WATCHDOG_TOKEN  (Jenkins API token for idle watchdog)
====================================================================
EOF
