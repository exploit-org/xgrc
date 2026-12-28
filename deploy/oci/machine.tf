# A small machine that runs the collector container. It accepts no connections. The signing key is on a disk of its own,
# so it survives when Terraform replaces the machine.

locals {
  invitation_bucket = "${var.name}-invitation"
  create_network    = local.scheduled && var.subnet_id == null

  start = local.scheduled ? templatefile("${path.module}/cloud-init.yaml.tftpl", {
    image       = var.image
    server_url  = var.server_url
    tenancy     = var.tenancy_id
    home_region = var.home_region
    interval    = "PT${var.interval_hours}H"
    bucket      = local.invitation_bucket
  }) : ""
}

data "oci_identity_availability_domains" "all" {
  compartment_id = var.tenancy_id
}

data "oci_core_images" "oracle_linux" {
  count                    = local.one_if_scheduled
  compartment_id           = var.compartment_id
  operating_system         = "Oracle Linux"
  operating_system_version = "9"
  shape                    = var.shape
  sort_by                  = "TIMECREATED"
  sort_order               = "DESC"
}

data "oci_objectstorage_namespace" "own" {
  count          = local.one_if_scheduled
  compartment_id = var.compartment_id
}

# --- The invitation code goes through this private bucket and never through Terraform, which would keep it in its state.

resource "oci_objectstorage_bucket" "invitation" {
  count          = local.one_if_scheduled
  compartment_id = var.compartment_id
  namespace      = data.oci_objectstorage_namespace.own[0].namespace
  name           = local.invitation_bucket
  access_type    = "NoPublicAccess"
  freeform_tags  = var.tags
}

# --- A network with this machine only. It has no rule that lets anybody in.

resource "oci_core_vcn" "collector" {
  count          = local.create_network ? 1 : 0
  compartment_id = var.compartment_id
  display_name   = var.name
  cidr_blocks    = ["10.90.0.0/28"]
  freeform_tags  = var.tags
}

resource "oci_core_internet_gateway" "collector" {
  count          = local.create_network ? 1 : 0
  compartment_id = var.compartment_id
  vcn_id         = oci_core_vcn.collector[0].id
  display_name   = var.name
  freeform_tags  = var.tags
}

resource "oci_core_route_table" "collector" {
  count          = local.create_network ? 1 : 0
  compartment_id = var.compartment_id
  vcn_id         = oci_core_vcn.collector[0].id
  display_name   = var.name
  freeform_tags  = var.tags

  route_rules {
    destination       = "0.0.0.0/0"
    network_entity_id = oci_core_internet_gateway.collector[0].id
  }
}

# Oracle's default list of a new network opens SSH. This empties it.
resource "oci_core_default_security_list" "closed" {
  count                      = local.create_network ? 1 : 0
  manage_default_resource_id = oci_core_vcn.collector[0].default_security_list_id
}

resource "oci_core_security_list" "outgoing" {
  count          = local.create_network ? 1 : 0
  compartment_id = var.compartment_id
  vcn_id         = oci_core_vcn.collector[0].id
  display_name   = "${var.name}-outgoing"
  freeform_tags  = var.tags

  egress_security_rules {
    destination = "0.0.0.0/0"
    protocol    = "all"
  }
}

resource "oci_core_subnet" "collector" {
  count             = local.create_network ? 1 : 0
  compartment_id    = var.compartment_id
  vcn_id            = oci_core_vcn.collector[0].id
  display_name      = var.name
  cidr_block        = "10.90.0.0/28"
  route_table_id    = oci_core_route_table.collector[0].id
  security_list_ids = [oci_core_security_list.outgoing[0].id]
  freeform_tags     = var.tags
}

# --- The machine and the disk with the key.

resource "oci_core_volume" "keys" {
  count               = local.one_if_scheduled
  compartment_id      = var.compartment_id
  availability_domain = data.oci_identity_availability_domains.all.availability_domains[var.availability_domain - 1].name
  display_name        = "${var.name}-keys"
  # The smallest one that Oracle offers
  size_in_gbs   = 50
  freeform_tags = var.tags
}

# The machine reads its start file only once, so a new file needs a new machine.
resource "terraform_data" "start" {
  input = sha256(local.start)
}

resource "oci_core_instance" "collector" {
  count                = local.one_if_scheduled
  compartment_id       = var.compartment_id
  availability_domain  = oci_core_volume.keys[0].availability_domain
  display_name         = var.name
  shape                = var.shape
  preserve_boot_volume = false
  freeform_tags        = var.tags

  shape_config {
    ocpus         = 1
    memory_in_gbs = 4
  }

  source_details {
    source_type = "image"
    source_id   = data.oci_core_images.oracle_linux[0].images[0].id
  }

  create_vnic_details {
    subnet_id = var.subnet_id == null ? oci_core_subnet.collector[0].id : var.subnet_id
    # Only for outgoing connections. The network has no rule that lets anybody in.
    assign_public_ip = var.subnet_id == null
  }

  instance_options {
    are_legacy_imds_endpoints_disabled = true
  }

  metadata = {
    user_data = base64encode(local.start)
  }

  lifecycle {
    precondition {
      condition     = var.image != null && var.compartment_id != null
      error_message = "Set image to the container image of the collector, and compartment_id to a compartment for the machine."
    }

    ignore_changes       = [source_details[0].source_id]
    replace_triggered_by = [terraform_data.start]
  }
}

resource "oci_core_volume_attachment" "keys" {
  count           = local.one_if_scheduled
  attachment_type = "paravirtualized"
  instance_id     = oci_core_instance.collector[0].id
  volume_id       = oci_core_volume.keys[0].id
  device          = "/dev/oracleoci/oraclevdb"
}
