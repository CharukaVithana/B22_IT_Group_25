variable "project_id" {
  description = "GCP Project ID"
  type        = string
}

variable "billing_account_id" {
  description = "GCP Billing Account ID for budget alerts (pass via TF_VAR_billing_account_id or GitHub Secret)"
  type        = string
}

variable "region" {
  description = "GCP region (us-central1 is lowest cost)"
  type        = string
  default     = "us-central1"
}

variable "zone" {
  description = "GCP zone"
  type        = string
  default     = "us-central1-a"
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
  description = "CIDR ranges allowed to access Jenkins port 8080"
  type        = list(string)
  default     = ["0.0.0.0/0"]
}

variable "duckdns_domain" {
  description = "Optional DuckDNS subdomain (without .duckdns.org) to auto-update on boot"
  type        = string
  default     = ""
}

variable "duckdns_token" {
  description = "Optional DuckDNS API token"
  type        = string
  default     = ""
  sensitive   = true
}
