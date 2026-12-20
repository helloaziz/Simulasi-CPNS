output "cloud_run_service_name" {
  description = "Deployed Cloud Run v2 service name"
  value       = google_cloud_run_v2_service.web.name
}

output "cloud_run_service_uri" {
  description = "Public HTTPS URI assigned by Cloud Run"
  value       = google_cloud_run_v2_service.web.uri
}

output "artifact_registry_repo_id" {
  description = "Artifact Registry Docker repository ID"
  value       = google_artifact_registry_repository.app.id
}

output "runtime_service_account_email" {
  description = "Dedicated least-privilege runtime service account email"
  value       = google_service_account.runtime.email
}
