output "instance_name" {
  description = "Compute Engine instance name"
  value       = google_compute_instance.jenkins.name
}

output "zone" {
  description = "Compute Engine zone"
  value       = google_compute_instance.jenkins.zone
}

output "provisioning_model" {
  description = "Active provisioning model (SPOT or STANDARD)"
  value       = var.use_spot ? "SPOT" : "STANDARD"
}

output "wake_proxy_artifact_repo" {
  description = "Artifact Registry Docker repository path for the wake-proxy image"
  value       = "${var.region}-docker.pkg.dev/${var.project_id}/${google_artifact_registry_repository.wake_proxy.repository_id}"
}

output "wake_proxy_url" {
  description = "Cloud Run wake-proxy base URL (empty if wake_proxy_image not set)"
  value       = length(google_cloud_run_v2_service.wake_proxy) > 0 ? google_cloud_run_v2_service.wake_proxy[0].uri : ""
}

output "wake_proxy_webhook_url" {
  description = "GitHub Webhook URL to configure in repository settings"
  value       = length(google_cloud_run_v2_service.wake_proxy) > 0 ? "${google_cloud_run_v2_service.wake_proxy[0].uri}/webhook" : ""
}
