output "service_account" {
  description = "Service account of the collector."
  value       = google_service_account.collector.email
}

output "log_command" {
  description = "Shows the log of the collector, with the server key ID to compare. Null without a machine."
  value = local.scheduled ? join(" ", [
    "gcloud logging read",
    "'resource.type=\"gce_instance\" AND resource.labels.instance_id=\"${google_compute_instance.collector[0].instance_id}\"'",
    "--project=${var.project} --freshness=1h --limit=100 --format='value(jsonPayload.message, textPayload)'"
  ]) : null
}
