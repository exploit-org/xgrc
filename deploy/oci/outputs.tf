output "dynamic_group" {
  description = "OCID of the dynamic group of the collector."
  value       = oci_identity_dynamic_group.collector.id
}

output "invitation_command" {
  description = "Passes the invitation code to the machine. Null without a machine."
  value = local.scheduled ? join(" ", [
    "oci os object put --region ${var.home_region} --bucket-name ${local.invitation_bucket}",
    "--name code --force --file invite.txt"
  ]) : null
}

output "log_command" {
  description = "Shows the log of the collector, with the server key ID to compare. Null without a machine."
  value = local.scheduled ? join(" ", [
    "oci compute console-history get-content --region ${var.home_region} --file - --length 1000000",
    "--instance-console-history-id \"$(oci compute console-history capture --region ${var.home_region}",
    "--instance-id ${oci_core_instance.collector[0].id} --wait-for-state SUCCEEDED --query data.id --raw-output)\""
  ]) : null
}
