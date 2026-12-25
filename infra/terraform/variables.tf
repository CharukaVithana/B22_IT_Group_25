variable "project_id" {
  description = "GCP Project ID"
  type        = string
}

variable "billing_account_id" {
  description = "GCP Billing Account ID for budget alerts (pass via TF_VAR_billing_account_id or GitHub Secret)"
  type        = string
}

variable "region" {
  description = "GCP region (us-west4 has lowest Spot pricing)"
  type        = string
  default     = "us-west4"
}

variable "zone" {
  description = "GCP zone"
  type        = string
  default     = "us-west4-b"
}

variable "machine_type" {
  description = "Compute Engine machine type"
  type        = string
  default     = "e2-standard-2"
}

variable "use_spot" {
  description = "Use Spot VM provisioning (set false for on-demand fallback)"
  type        = bool
  default     = true
}

variable "jenkins_disk_size_gb" {
  description = "Size of the separate persistent disk for /var/lib/jenkins"
  type        = number
  default     = 30
}

variable "idle_shutdown_minutes" {
  description = "Minutes of inactivity before auto-shutdown"
  type        = number
  default     = 20
}

variable "monthly_budget_usd" {
  description = "Monthly GCP billing budget alert threshold in USD"
  type        = number
  default     = 10
}

variable "allowed_jenkins_cidrs" {
  description = "Explicit CIDR ranges allowed to access Jenkins HTTP port 8080 (empty by default; prefer Tailscale Funnel or IAP)"
  type        = list(string)
  default     = []
}

variable "jenkins_watchdog_user" {
  description = "Optional Jenkins username for authenticated idle watchdog checks"
  type        = string
  default     = ""
}

variable "jenkins_watchdog_token" {
  description = "Optional Jenkins API token for authenticated idle watchdog checks (stored in Secret Manager)"
  type        = string
  default     = ""
  sensitive   = true
}

variable "tailscale_authkey" {
  description = "Optional reusable ephemeral Tailscale auth key (stored in Secret Manager) to expose Jenkins via Tailscale Funnel"
  type        = string
  default     = ""
  sensitive   = true
}

variable "wake_proxy_image" {
  description = "Container image URI for the Cloud Run wake-proxy service (set to deploy Cloud Run)"
  type        = string
  default     = ""
}

variable "github_webhook_secret" {
  description = "GitHub webhook HMAC secret used by the Cloud Run wake-proxy (stored in Secret Manager)"
  type        = string
  default     = ""
  sensitive   = true
}

variable "max_hourly_usd" {
  description = "Maximum hourly USD rate allowed by the wake-proxy Price Guard"
  type        = number
  default     = 0.05
}

variable "jenkins_base_url" {
  description = "Optional HTTPS base URL for Jenkins (e.g. Tailscale Funnel URL) used by wake-proxy instead of ephemeral IP:8080"
  type        = string
  default     = ""
}
