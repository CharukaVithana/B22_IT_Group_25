#!/usr/bin/env bash
# Idempotent GCP bootstrap script for the ephemeral Jenkins infrastructure.
# Usage:
#   1. Copy .env.example to .env and fill in GCP_PROJECT_ID / GCP_BILLING_ACCOUNT_ID, then run:
#        bash infra/scripts/bootstrap_gcp.sh
#   2. Or pass arguments directly:
#        bash infra/scripts/bootstrap_gcp.sh <PROJECT_ID> <BILLING_ACCOUNT_ID> [REGION]

set -euo pipefail

if [ -f .env ]; then
  set -a
  # shellcheck disable=SC1091
  source .env
  set +a
fi

PROJECT_ID="${1:-${GCP_PROJECT_ID:-}}"
BILLING_ACCOUNT_ID="${2:-${GCP_BILLING_ACCOUNT_ID:-}}"
REGION="${3:-${GCP_REGION:-us-west4}}"

if [ -z "${PROJECT_ID}" ] || [ -z "${BILLING_ACCOUNT_ID}" ]; then
  echo "Usage: bash $0 <PROJECT_ID> <BILLING_ACCOUNT_ID> [REGION]" >&2
  echo "Or set GCP_PROJECT_ID and GCP_BILLING_ACCOUNT_ID in .env" >&2
  exit 1
fi
TF_STATE_BUCKET="${PROJECT_ID}-tfstate"
SA_NAME="github-actions-tf"
SA_EMAIL="${SA_NAME}@${PROJECT_ID}.iam.gserviceaccount.com"
KEY_OUT="/tmp/gcp-sa-key-${PROJECT_ID}.json"

echo "==> Setting active project: ${PROJECT_ID}"
gcloud config set project "${PROJECT_ID}"

echo "==> Enabling required GCP APIs..."
gcloud services enable \
  compute.googleapis.com \
  run.googleapis.com \
  cloudbilling.googleapis.com \
  billingbudgets.googleapis.com \
  cloudresourcemanager.googleapis.com \
  iam.googleapis.com \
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

echo "==> Granting project IAM roles to ${SA_EMAIL}..."
for ROLE in \
  roles/compute.admin \
  roles/iam.serviceAccountAdmin \
  roles/iam.serviceAccountUser \
  roles/resourcemanager.projectIamAdmin \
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

echo "==> Ensuring JSON key exists at ${KEY_OUT} (outside git repo)..."
if [ ! -f "${KEY_OUT}" ]; then
  gcloud iam service-accounts keys create "${KEY_OUT}" \
    --iam-account="${SA_EMAIL}"
  chmod 600 "${KEY_OUT}"
else
  echo "    Key file already exists at ${KEY_OUT}, skipping to avoid duplicate keys."
fi

cat <<EOF

====================================================================
Bootstrap complete!

Add these 4 secrets to your GitHub fork
(Settings -> Secrets and variables -> Actions -> New repository secret):

  1. GCP_PROJECT_ID         = ${PROJECT_ID}
  2. GCP_BILLING_ACCOUNT_ID = ${BILLING_ACCOUNT_ID}
  3. TF_STATE_BUCKET        = ${TF_STATE_BUCKET}
  4. GCP_SA_KEY             = <contents of ${KEY_OUT}>

After pasting GCP_SA_KEY into GitHub, delete the local key file:
  rm -f "${KEY_OUT}"
====================================================================
EOF
