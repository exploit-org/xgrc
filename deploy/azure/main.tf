terraform {
  # Older versions would store the invitation code in the state.
  required_version = ">= 1.11"

  required_providers {
    azurerm = {
      source  = "hashicorp/azurerm"
      version = ">= 5.0"
    }
    azuread = {
      source  = "hashicorp/azuread"
      version = ">= 3.0"
    }
  }
}

provider "azurerm" {
  subscription_id = var.subscription_id

  features {}
}

data "azurerm_client_config" "current" {}

locals {
  scheduled        = var.server_url != null
  one_if_scheduled = local.scheduled ? 1 : 0

  tenant = data.azurerm_client_config.current.tenant_id
  whole  = length(var.subscriptions) == 0
  # The group at the top of a tenant has the ID of the tenant. New subscriptions land below it.
  scopes = local.whole ? ["/providers/Microsoft.Management/managementGroups/${local.tenant}"] : [
    for id in var.subscriptions : "/subscriptions/${id}"
  ]

  permissions = jsondecode(file("${path.module}/permissions.json"))
  # Azure refuses the right about management groups in a role for subscriptions.
  actions = [
    for item in local.permissions : item.action
    if local.whole || !startswith(item.action, "Microsoft.Management/")
  ]
}

resource "azurerm_resource_group" "collector" {
  name     = var.name
  location = var.location
  tags     = var.tags
}

resource "azurerm_user_assigned_identity" "collector" {
  name                = var.name
  resource_group_name = azurerm_resource_group.collector.name
  location            = azurerm_resource_group.collector.location
  tags                = var.tags
}

# --- The role with exactly the actions of permissions.json.

resource "azurerm_role_definition" "collector" {
  name              = var.name
  scope             = local.scopes[0]
  description       = "Lets XGRC read security settings and the list of resources. It cannot change anything."
  assignable_scopes = local.scopes

  permissions {
    actions = local.actions
  }
}

resource "azurerm_role_assignment" "collector" {
  for_each           = toset(local.scopes)
  scope              = each.value
  role_definition_id = azurerm_role_definition.collector.role_definition_resource_id
  principal_id       = azurerm_user_assigned_identity.collector.principal_id
  principal_type     = "ServicePrincipal"
}

# --- The age of app secrets is in Microsoft Graph, which has rights of its own.

data "azuread_application_published_app_ids" "known" {
  count = var.read_app_secrets ? 1 : 0
}

data "azuread_service_principal" "graph" {
  count     = var.read_app_secrets ? 1 : 0
  client_id = data.azuread_application_published_app_ids.known[0].result["MicrosoftGraph"]
}

resource "azuread_app_role_assignment" "applications" {
  count               = var.read_app_secrets ? 1 : 0
  app_role_id         = data.azuread_service_principal.graph[0].app_role_ids["Application.Read.All"]
  principal_object_id = azurerm_user_assigned_identity.collector.principal_id
  resource_object_id  = data.azuread_service_principal.graph[0].object_id
}
