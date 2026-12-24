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

# Firewall rule for Jenkins UI and GitHub webhooks (port 8080)
resource "google_compute_firewall" "jenkins_http" {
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
    email  = google_service_account.jenkins_vm.email
    scopes = ["logging-write", "monitoring-write"]
  }

  metadata = {
    idle-shutdown-minutes = tostring(var.idle_shutdown_minutes)
  }

  metadata_startup_script = templatefile("${path.module}/startup.sh", {
    idle_shutdown_minutes  = var.idle_shutdown_minutes
    jenkins_watchdog_user  = var.jenkins_watchdog_user
    jenkins_watchdog_token = var.jenkins_watchdog_token
    tailscale_authkey      = var.tailscale_authkey
  })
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
