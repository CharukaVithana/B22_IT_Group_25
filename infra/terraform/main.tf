terraform {
  required_version = ">= 1.5.0"

  required_providers {
    google = {
      source  = "hashicorp/google"
      version = "~> 5.40"
    }
  }

  backend "gcs" {
    prefix = "jenkins-infra"
  }
}

provider "google" {
  project = var.project_id
  region  = var.region
  zone    = var.zone
}

data "google_project" "current" {
  project_id = var.project_id
}

# Service Account for the Jenkins VM (minimal permissions)
resource "google_service_account" "jenkins_vm" {
  account_id   = "jenkins-vm-sa"
  display_name = "Jenkins Ephemeral VM Service Account"
}

# Separate persistent disk for /var/lib/jenkins so data survives Spot/On-Demand VM swaps
resource "google_compute_disk" "jenkins_data" {
  name = "jenkins-data-disk"
  type = "pd-standard"
  zone = var.zone
  size = var.jenkins_disk_size_gb

  lifecycle {
    prevent_destroy = true
    ignore_changes  = [snapshot]
  }
}

# Optional Secret Manager secrets for VM startup (avoids placing credentials in guest-readable metadata)
resource "google_secret_manager_secret" "jenkins_watchdog_token" {
  count     = nonsensitive(var.jenkins_watchdog_token != "") ? 1 : 0
  secret_id = "jenkins-watchdog-token"

  replication {
    auto {}
  }
}

resource "google_secret_manager_secret_version" "jenkins_watchdog_token" {
  count       = nonsensitive(var.jenkins_watchdog_token != "") ? 1 : 0
  secret      = google_secret_manager_secret.jenkins_watchdog_token[0].id
  secret_data = var.jenkins_watchdog_token
}

resource "google_secret_manager_secret_iam_member" "jenkins_vm_watchdog_secret" {
  count     = nonsensitive(var.jenkins_watchdog_token != "") ? 1 : 0
  secret_id = google_secret_manager_secret.jenkins_watchdog_token[0].id
  role      = "roles/secretmanager.secretAccessor"
  member    = "serviceAccount:${google_service_account.jenkins_vm.email}"
}

resource "google_secret_manager_secret" "tailscale_authkey" {
  count     = nonsensitive(var.tailscale_authkey != "") ? 1 : 0
  secret_id = "jenkins-tailscale-authkey"

  replication {
    auto {}
  }
}

resource "google_secret_manager_secret_version" "tailscale_authkey" {
  count       = nonsensitive(var.tailscale_authkey != "") ? 1 : 0
  secret      = google_secret_manager_secret.tailscale_authkey[0].id
  secret_data = var.tailscale_authkey
}

resource "google_secret_manager_secret_iam_member" "jenkins_vm_tailscale_secret" {
  count     = nonsensitive(var.tailscale_authkey != "") ? 1 : 0
  secret_id = google_secret_manager_secret.tailscale_authkey[0].id
  role      = "roles/secretmanager.secretAccessor"
  member    = "serviceAccount:${google_service_account.jenkins_vm.email}"
}

# Firewall rule for Jenkins HTTP port 8080 (only created when explicit CIDRs are provided)
resource "google_compute_firewall" "jenkins_http" {
  count   = length(var.allowed_jenkins_cidrs) > 0 ? 1 : 0
  name    = "allow-jenkins-8080"
  network = "default"

  allow {
    protocol = "tcp"
    ports    = ["8080"]
  }

  source_ranges = var.allowed_jenkins_cidrs
  target_tags   = ["jenkins-server"]
}

# Firewall rule for SSH via Identity-Aware Proxy (IAP)
resource "google_compute_firewall" "jenkins_iap_ssh" {
  name    = "allow-jenkins-iap-ssh"
  network = "default"

  allow {
    protocol = "tcp"
    ports    = ["22"]
  }

  source_ranges = ["35.235.240.0/20"]
  target_tags   = ["jenkins-server"]
}

# Ephemeral Jenkins Compute Engine VM (Spot by default, On-Demand when use_spot = false)
resource "google_compute_instance" "jenkins" {
  name                      = "jenkins-ci-vm"
  machine_type              = var.machine_type
  zone                      = var.zone
  tags                      = ["jenkins-server"]
  allow_stopping_for_update = true

  boot_disk {
    initialize_params {
      image = "debian-cloud/debian-12"
      size  = 20
      type  = "pd-standard"
    }
  }

  attached_disk {
    source      = google_compute_disk.jenkins_data.id
    device_name = "jenkins-data"
    mode        = "READ_WRITE"
  }

  network_interface {
    network = "default"
    # Ephemeral external IP (no idle static IP charges)
    access_config {}
  }

  scheduling {
    preemptible                 = var.use_spot
    automatic_restart           = false
    on_host_maintenance         = "TERMINATE"
    provisioning_model          = var.use_spot ? "SPOT" : "STANDARD"
    instance_termination_action = var.use_spot ? "STOP" : null
  }

  service_account {
    email = google_service_account.jenkins_vm.email
    scopes = [
      "logging-write",
      "monitoring-write",
      "https://www.googleapis.com/auth/cloud-platform",
    ]
  }

  metadata = {
    idle-shutdown-minutes = tostring(var.idle_shutdown_minutes)
  }

  metadata_startup_script = templatefile("${path.module}/startup.sh", {
    project_id                    = var.project_id
    idle_shutdown_minutes         = var.idle_shutdown_minutes
    jenkins_watchdog_user         = var.jenkins_watchdog_user
    jenkins_watchdog_token_secret = nonsensitive(var.jenkins_watchdog_token != "") ? google_secret_manager_secret.jenkins_watchdog_token[0].secret_id : ""
    tailscale_authkey_secret      = nonsensitive(var.tailscale_authkey != "") ? google_secret_manager_secret.tailscale_authkey[0].secret_id : ""
  })

  depends_on = [
    google_secret_manager_secret_version.jenkins_watchdog_token,
    google_secret_manager_secret_iam_member.jenkins_vm_watchdog_secret,
    google_secret_manager_secret_version.tailscale_authkey,
    google_secret_manager_secret_iam_member.jenkins_vm_tailscale_secret,
  ]
}

# Artifact Registry repository for the wake-proxy container image
resource "google_artifact_registry_repository" "wake_proxy" {
  location      = var.region
  repository_id = "jenkins-wake-proxy"
  description   = "Container images for the Jenkins Cloud Run auto-wake webhook proxy"
  format        = "DOCKER"
}

# Service Account for the Cloud Run Wake Proxy
resource "google_service_account" "wake_proxy" {
  account_id   = "jenkins-wake-proxy-sa"
  display_name = "Jenkins Cloud Run Wake Proxy SA"
}

resource "google_compute_instance_iam_member" "wake_proxy_compute" {
  project       = var.project_id
  zone          = var.zone
  instance_name = google_compute_instance.jenkins.name
  role          = "roles/compute.instanceAdmin.v1"
  member        = "serviceAccount:${google_service_account.wake_proxy.email}"
}

# Durable Cloud Tasks queue for asynchronous VM wake + webhook forwarding
resource "google_cloud_tasks_queue" "wake_queue" {
  name     = "jenkins-wake-queue"
  location = var.region

  retry_config {
    max_attempts  = 5
    min_backoff   = "10s"
    max_backoff   = "60s"
    max_doublings = 3
  }
}

resource "google_cloud_tasks_queue_iam_member" "wake_proxy_enqueuer" {
  project  = var.project_id
  location = var.region
  name     = google_cloud_tasks_queue.wake_queue.name
  role     = "roles/cloudtasks.enqueuer"
  member   = "serviceAccount:${google_service_account.wake_proxy.email}"
}

# Secret Manager secret for GitHub webhook HMAC verification
resource "google_secret_manager_secret" "github_webhook_secret" {
  count     = nonsensitive(var.github_webhook_secret != "") ? 1 : 0
  secret_id = "jenkins-github-webhook-secret"

  replication {
    auto {}
  }
}

resource "google_secret_manager_secret_version" "github_webhook_secret" {
  count       = nonsensitive(var.github_webhook_secret != "") ? 1 : 0
  secret      = google_secret_manager_secret.github_webhook_secret[0].id
  secret_data = var.github_webhook_secret
}

resource "google_secret_manager_secret_iam_member" "wake_proxy_webhook_secret" {
  count     = nonsensitive(var.github_webhook_secret != "") ? 1 : 0
  secret_id = google_secret_manager_secret.github_webhook_secret[0].id
  role      = "roles/secretmanager.secretAccessor"
  member    = "serviceAccount:${google_service_account.wake_proxy.email}"
}

# Cloud Run v2 service for the Auto-Wake Webhook Proxy (deployed when wake_proxy_image is provided)
resource "google_cloud_run_v2_service" "wake_proxy" {
  count    = var.wake_proxy_image != "" ? 1 : 0
  name     = "jenkins-wake-proxy"
  location = var.region
  ingress  = "INGRESS_TRAFFIC_ALL"

  template {
    service_account = google_service_account.wake_proxy.email
    timeout         = "300s"

    scaling {
      min_instance_count = 0
      max_instance_count = 2
    }

    containers {
      image = var.wake_proxy_image

      env {
        name  = "GCP_PROJECT_ID"
        value = var.project_id
      }
      env {
        name  = "GCP_REGION"
        value = var.region
      }
      env {
        name  = "GCP_ZONE"
        value = var.zone
      }
      env {
        name  = "JENKINS_INSTANCE_NAME"
        value = google_compute_instance.jenkins.name
      }
      env {
        name  = "JENKINS_MACHINE_TYPE"
        value = var.machine_type
      }
      env {
        name  = "MAX_HOURLY_USD"
        value = tostring(var.max_hourly_usd)
      }
      env {
        name  = "CLOUD_TASKS_QUEUE"
        value = google_cloud_tasks_queue.wake_queue.name
      }
      env {
        name  = "JENKINS_BASE_URL"
        value = var.jenkins_base_url
      }

      dynamic "env" {
        for_each = nonsensitive(var.github_webhook_secret != "" ? [1] : [])
        content {
          name = "GITHUB_WEBHOOK_SECRET"
          value_source {
            secret_key_ref {
              secret  = google_secret_manager_secret.github_webhook_secret[0].secret_id
              version = "latest"
            }
          }
        }
      }
    }
  }

  depends_on = [
    google_secret_manager_secret_version.github_webhook_secret,
    google_secret_manager_secret_iam_member.wake_proxy_webhook_secret,
  ]
}

resource "google_cloud_run_v2_service_iam_member" "wake_proxy_invoker" {
  count    = var.wake_proxy_image != "" ? 1 : 0
  project  = var.project_id
  location = var.region
  name     = google_cloud_run_v2_service.wake_proxy[0].name
  role     = "roles/run.invoker"
  member   = "allUsers"
}

# Monthly GCP Billing Budget Alert ($10/month default)
resource "google_billing_budget" "monthly_cap" {
  billing_account = var.billing_account_id
  display_name    = format("ITQA Jenkins Monthly Budget ($%d)", var.monthly_budget_usd)

  budget_filter {
    projects = ["projects/${data.google_project.current.number}"]
  }

  amount {
    specified_amount {
      currency_code = "USD"
      units         = tostring(var.monthly_budget_usd)
    }
  }

  threshold_rules {
    threshold_percent = 0.5
  }

  threshold_rules {
    threshold_percent = 0.8
  }

  threshold_rules {
    threshold_percent = 1.0
  }
}
