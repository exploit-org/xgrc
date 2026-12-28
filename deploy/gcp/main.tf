terraform {
  # Older versions would store the invitation code in the state.
  required_version = ">= 1.11"

  required_providers {
    google = {
      source  = "hashicorp/google"
      version = ">= 7.0"
    }
  }
}

locals {
  scheduled        = var.server_url != null
  one_if_scheduled = local.scheduled ? 1 : 0

  scope_type = split("/", var.scope)[0]
  scope_id   = split("/", var.scope)[1]
  # A folder has no custom roles of its own, so its role is defined in the organization.
  organization = local.scope_type == "organizations" ? local.scope_id : var.organization_id

  permissions = jsondecode(file("${path.module}/permissions.json"))
  # Google refuses the permissions about folders and organizations in a role of a single project.
  granted = [
    for item in local.permissions : item.permission
    if local.scope_type != "projects" || item.level == "project"
  ]

  # The APIs that the collector asks. Google counts most requests here, in the project of the collector.
  apis = toset(concat([
    "cloudasset.googleapis.com",
    "cloudresourcemanager.googleapis.com",
    "compute.googleapis.com",
    "iam.googleapis.com",
    "logging.googleapis.com",
    "orgpolicy.googleapis.com",
    "serviceusage.googleapis.com",
    "sqladmin.googleapis.com",
    "storage.googleapis.com",
  ], local.scheduled ? ["secretmanager.googleapis.com"] : []))
}

resource "google_project_service" "used" {
  for_each           = local.apis
  project            = var.project
  service            = each.value
  disable_on_destroy = false
}

resource "google_service_account" "collector" {
  project      = var.project
  account_id   = var.name
  display_name = "XGRC collector"
  description  = "Reads security settings for XGRC. It cannot change anything."

  depends_on = [google_project_service.used]
}

# --- The role with exactly the permissions of permissions.json.

resource "google_organization_iam_custom_role" "collector" {
  count       = local.scope_type == "projects" ? 0 : 1
  org_id      = local.organization
  role_id     = var.role_id
  title       = "XGRC collector"
  description = "Reads security settings and the list of resources."
  permissions = local.granted

  lifecycle {
    precondition {
      condition     = local.organization != null
      error_message = "Set organization_id, because Google defines the role for a folder in the organization."
    }
  }
}

resource "google_project_iam_custom_role" "collector" {
  count       = local.scope_type == "projects" ? 1 : 0
  project     = local.scope_id
  role_id     = var.role_id
  title       = "XGRC collector"
  description = "Reads security settings and the list of resources."
  permissions = local.granted
}

resource "google_organization_iam_member" "collector" {
  count  = local.scope_type == "organizations" ? 1 : 0
  org_id = local.scope_id
  role   = google_organization_iam_custom_role.collector[0].name
  member = google_service_account.collector.member
}

resource "google_folder_iam_member" "collector" {
  count  = local.scope_type == "folders" ? 1 : 0
  folder = var.scope
  role   = google_organization_iam_custom_role.collector[0].name
  member = google_service_account.collector.member
}

resource "google_project_iam_member" "collector" {
  count   = local.scope_type == "projects" ? 1 : 0
  project = local.scope_id
  role    = google_project_iam_custom_role.collector[0].name
  member  = google_service_account.collector.member
}
