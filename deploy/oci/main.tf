terraform {
  required_version = ">= 1.5"

  required_providers {
    oci = {
      source  = "oracle/oci"
      version = ">= 7.0"
    }
  }
}

# Oracle accepts changes to groups and policies only in the home region. The machine is there too.
provider "oci" {
  region = var.home_region
}

locals {
  scheduled        = var.server_url != null
  one_if_scheduled = local.scheduled ? 1 : 0

  permissions = jsondecode(file("${path.module}/permissions.json"))
  subject     = "dynamic-group id ${oci_identity_dynamic_group.collector.id}"
}

# The identity of the collector. It has no key: Oracle gives short-lived tokens to whatever matches the rule.
resource "oci_identity_dynamic_group" "collector" {
  compartment_id = var.tenancy_id
  name           = var.name
  description    = "XGRC collector. It reads security settings and cannot change anything."
  matching_rule  = local.scheduled ? "ALL {instance.id = '${oci_core_instance.collector[0].id}'}" : var.matching_rule
  freeform_tags  = var.tags

  lifecycle {
    precondition {
      condition     = local.scheduled || var.matching_rule != null
      error_message = "Set server_url to create a machine, or matching_rule to name your own."
    }
  }
}

# The rights are exactly the ones of permissions.json.
resource "oci_identity_policy" "collector" {
  compartment_id = var.tenancy_id
  name           = var.name
  description    = "What the XGRC collector may read."
  freeform_tags  = var.tags

  statements = concat(
    [
      for item in local.permissions : join(" ", concat(
        ["allow", local.subject, "to", item.right, "in tenancy"],
        can(item.condition) ? ["where", item.condition] : []
      ))
    ],
    # Only for the bucket with the invitation code.
    local.scheduled ? [
      "allow ${local.subject} to read objects in compartment id ${var.compartment_id} where target.bucket.name = '${local.invitation_bucket}'"
    ] : []
  )
}
