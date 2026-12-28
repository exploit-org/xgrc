output "client_id" {
  description = "Client ID of the identity, for AZURE_CLIENT_ID."
  value       = azurerm_user_assigned_identity.collector.client_id
}

output "log_command" {
  description = "Shows the log of the collector, with the server key ID to compare. Null without a machine."
  value = local.scheduled ? join(" ", [
    "az vm run-command invoke --resource-group ${azurerm_resource_group.collector.name} --name ${var.name}",
    "--command-id RunShellScript --scripts 'journalctl -u xgrc-collector --no-pager -n 60'",
    "--query 'value[0].message' --output tsv"
  ]) : null
}
