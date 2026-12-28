# A small machine that runs the collector container. It has no public address and no inbound rule. The signing key is on
# a disk of its own, so it survives when Terraform replaces the machine.

locals {
  registry    = var.image == null ? "" : split("/", var.image)[0]
  in_azure    = endswith(local.registry, ".azurecr.io")
  vault_name  = "xgrc-${substr(sha256("${data.azurerm_client_config.current.subscription_id}/${var.name}"), 0, 16)}"
  key_disk_no = 10
}

resource "azurerm_virtual_network" "collector" {
  count               = local.scheduled && var.subnet_id == null ? 1 : 0
  name                = var.name
  resource_group_name = azurerm_resource_group.collector.name
  location            = azurerm_resource_group.collector.location
  address_space       = ["10.90.0.0/27"]
  tags                = var.tags
}

resource "azurerm_subnet" "collector" {
  count                           = local.scheduled && var.subnet_id == null ? 1 : 0
  name                            = "collector"
  resource_group_name             = azurerm_resource_group.collector.name
  virtual_network_name            = azurerm_virtual_network.collector[0].name
  address_prefixes                = ["10.90.0.0/28"]
  default_outbound_access_enabled = false
}

# The machine needs a way out, to Azure and to the XGRC server.
resource "azurerm_public_ip" "out" {
  count               = local.scheduled && var.subnet_id == null ? 1 : 0
  name                = "${var.name}-out"
  resource_group_name = azurerm_resource_group.collector.name
  location            = azurerm_resource_group.collector.location
  allocation_method   = "Static"
  sku                 = "Standard"
  tags                = var.tags
}

resource "azurerm_network_security_group" "collector" {
  count               = local.scheduled && var.subnet_id == null ? 1 : 0
  name                = var.name
  resource_group_name = azurerm_resource_group.collector.name
  location            = azurerm_resource_group.collector.location
  tags                = var.tags

  security_rule {
    name                       = "nobody-comes-in"
    priority                   = 100
    direction                  = "Inbound"
    access                     = "Deny"
    protocol                   = "*"
    source_port_range          = "*"
    destination_port_range     = "*"
    source_address_prefix      = "*"
    destination_address_prefix = "*"
  }
}

resource "azurerm_network_interface" "collector" {
  count               = local.one_if_scheduled
  name                = var.name
  resource_group_name = azurerm_resource_group.collector.name
  location            = azurerm_resource_group.collector.location
  tags                = var.tags

  ip_configuration {
    name                          = "collector"
    subnet_id                     = var.subnet_id == null ? azurerm_subnet.collector[0].id : var.subnet_id
    private_ip_address_allocation = "Dynamic"
    public_ip_address_id          = one(azurerm_public_ip.out[*].id)
  }
}

resource "azurerm_network_interface_security_group_association" "collector" {
  count                     = local.scheduled && var.subnet_id == null ? 1 : 0
  network_interface_id      = azurerm_network_interface.collector[0].id
  network_security_group_id = azurerm_network_security_group.collector[0].id
}

resource "azurerm_key_vault" "invitation" {
  count                      = local.one_if_scheduled
  name                       = local.vault_name
  resource_group_name        = azurerm_resource_group.collector.name
  location                   = azurerm_resource_group.collector.location
  tenant_id                  = local.tenant
  sku_name                   = "standard"
  soft_delete_retention_days = 7
  # Access policies work at once, and roles for a vault need some minutes.
  rbac_authorization_enabled = false
  tags                       = var.tags

  # Whoever runs Terraform writes the code.
  access_policy {
    tenant_id          = local.tenant
    object_id          = data.azurerm_client_config.current.object_id
    secret_permissions = ["Get", "Set", "Delete", "Purge", "Recover"]
  }

  access_policy {
    tenant_id          = local.tenant
    object_id          = azurerm_user_assigned_identity.collector.principal_id
    secret_permissions = ["Get"]
  }
}

resource "azurerm_key_vault_secret" "invitation" {
  count            = local.one_if_scheduled
  name             = "invitation"
  key_vault_id     = azurerm_key_vault.invitation[0].id
  value_wo         = coalesce(var.invitation_code, "used")
  value_wo_version = var.invitation_number
}

data "azurerm_container_registry" "images" {
  count               = local.in_azure && var.registry_resource_group != null ? 1 : 0
  name                = trimsuffix(local.registry, ".azurecr.io")
  resource_group_name = var.registry_resource_group
}

resource "azurerm_role_assignment" "pull" {
  count                = length(data.azurerm_container_registry.images)
  scope                = data.azurerm_container_registry.images[0].id
  role_definition_name = "AcrPull"
  principal_id         = azurerm_user_assigned_identity.collector.principal_id
  principal_type       = "ServicePrincipal"
}

resource "azurerm_managed_disk" "keys" {
  count                = local.one_if_scheduled
  name                 = "${var.name}-keys"
  resource_group_name  = azurerm_resource_group.collector.name
  location             = azurerm_resource_group.collector.location
  storage_account_type = "Standard_LRS"
  create_option        = "Empty"
  disk_size_gb         = 4
  tags                 = var.tags
}

resource "azurerm_linux_virtual_machine" "collector" {
  count                      = local.one_if_scheduled
  name                       = var.name
  resource_group_name        = azurerm_resource_group.collector.name
  location                   = azurerm_resource_group.collector.location
  size                       = var.machine_size
  admin_username             = "xgrc"
  network_interface_ids      = [azurerm_network_interface.collector[0].id]
  encryption_at_host_enabled = var.encryption_at_host
  secure_boot_enabled        = true
  vtpm_enabled               = true
  tags                       = var.tags

  admin_ssh_key {
    username   = "xgrc"
    public_key = var.ssh_public_key
  }

  identity {
    type         = "UserAssigned"
    identity_ids = [azurerm_user_assigned_identity.collector.id]
  }

  os_disk {
    caching              = "ReadWrite"
    storage_account_type = "Standard_LRS"
  }

  source_image_reference {
    publisher = "Canonical"
    offer     = "ubuntu-24_04-lts"
    sku       = "server"
    version   = "latest"
  }

  custom_data = base64encode(templatefile("${path.module}/cloud-init.yaml.tftpl", {
    image         = var.image
    registry      = local.in_azure ? local.registry : ""
    server_url    = var.server_url
    tenant        = local.tenant
    subscriptions = join(",", var.subscriptions)
    client_id     = azurerm_user_assigned_identity.collector.client_id
    interval      = "PT${var.interval_hours}H"
    vault         = azurerm_key_vault.invitation[0].vault_uri
    lun           = local.key_disk_no
    # A new number replaces the machine, so it tries the new code.
    invitation = var.invitation_number
  }))

  lifecycle {
    precondition {
      condition     = var.image != null && var.ssh_public_key != null
      error_message = "Set image to the container image of the collector, and ssh_public_key to a public key."
    }

    ignore_changes = [source_image_reference]
  }

  depends_on = [azurerm_key_vault_secret.invitation, azurerm_role_assignment.collector]
}

resource "azurerm_virtual_machine_data_disk_attachment" "keys" {
  count              = local.one_if_scheduled
  managed_disk_id    = azurerm_managed_disk.keys[0].id
  virtual_machine_id = azurerm_linux_virtual_machine.collector[0].id
  lun                = local.key_disk_no
  caching            = "None"
}
