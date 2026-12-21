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

output "external_ip" {
  description = "Current ephemeral external IP of the Jenkins VM"
  value       = try(google_compute_instance.jenkins.network_interface[0].access_config[0].nat_ip, "")
}

output "jenkins_url" {
  description = "Jenkins Web UI URL"
  value       = try("http://${google_compute_instance.jenkins.network_interface[0].access_config[0].nat_ip}:8080", "")
}
