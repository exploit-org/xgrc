# A small machine that runs the collector container. It accepts no connections. The signing key is on a disk of its own,
# so it survives when Terraform replaces the machine.

locals {
  # A digest has no colon in front of it, and the host of a registry can have a port.
  image_parts = var.image == null ? [] : split("/", split("@", var.image)[0])
  registry    = local.scheduled ? local.image_parts[0] : ""
  in_google   = endswith(local.registry, "-docker.pkg.dev")
}

resource "google_compute_network" "collector" {
  count                   = local.scheduled && var.subnetwork == null ? 1 : 0
  project                 = var.project
  name                    = var.name
  auto_create_subnetworks = false

  depends_on = [google_project_service.used]
}

resource "google_compute_subnetwork" "collector" {
  count                    = local.scheduled && var.subnetwork == null ? 1 : 0
  project                  = var.project
  region                   = var.region
  name                     = var.name
  network                  = google_compute_network.collector[0].id
  ip_cidr_range            = "10.90.0.0/28"
  private_ip_google_access = true
}

resource "google_secret_manager_secret" "invitation" {
  count     = local.one_if_scheduled
  project   = var.project
  secret_id = "${var.name}-invitation"

  replication {
    auto {}
  }

  depends_on = [google_project_service.used]
}

resource "google_secret_manager_secret_version" "invitation" {
  count                  = local.one_if_scheduled
  secret                 = google_secret_manager_secret.invitation[0].id
  secret_data_wo         = coalesce(var.invitation_code, "used")
  secret_data_wo_version = var.invitation_number
}

resource "google_secret_manager_secret_iam_member" "collector" {
  count     = local.one_if_scheduled
  project   = var.project
  secret_id = google_secret_manager_secret.invitation[0].secret_id
  role      = "roles/secretmanager.secretAccessor"
  member    = google_service_account.collector.member
}

resource "google_artifact_registry_repository_iam_member" "collector" {
  count      = local.in_google ? 1 : 0
  project    = local.image_parts[1]
  location   = trimsuffix(local.registry, "-docker.pkg.dev")
  repository = local.image_parts[2]
  role       = "roles/artifactregistry.reader"
  member     = google_service_account.collector.member
}

resource "google_compute_disk" "keys" {
  count   = local.one_if_scheduled
  project = var.project
  zone    = var.zone
  name    = "${var.name}-keys"
  type    = "pd-standard"
  size    = 10
  labels  = var.labels

  depends_on = [google_project_service.used]
}

data "google_compute_image" "container_os" {
  count   = local.one_if_scheduled
  project = "cos-cloud"
  family  = "cos-stable"
}

resource "google_compute_instance" "collector" {
  count        = local.one_if_scheduled
  project      = var.project
  zone         = var.zone
  name         = var.name
  machine_type = "e2-micro"
  labels       = var.labels

  allow_stopping_for_update = true

  boot_disk {
    initialize_params {
      image = data.google_compute_image.container_os[0].self_link
      size  = 10
    }
  }

  attached_disk {
    source      = google_compute_disk.keys[0].self_link
    device_name = "keys"
  }

  network_interface {
    subnetwork = var.subnetwork == null ? google_compute_subnetwork.collector[0].self_link : var.subnetwork

    # Only for outgoing connections. The network has no rule that lets anybody in.
    dynamic "access_config" {
      for_each = var.subnetwork == null ? [1] : []
      content {}
    }
  }

  service_account {
    email = google_service_account.collector.email
    # The role above sets the real limit. Google accepts no narrower scope for some of the questions.
    scopes = ["cloud-platform"]
  }

  shielded_instance_config {
    enable_secure_boot = true
  }

  metadata = {
    block-project-ssh-keys = "TRUE"
    google-logging-enabled = "true"
    user-data = templatefile("${path.module}/cloud-init.yaml.tftpl", {
      image      = var.image
      registry   = local.in_google ? local.registry : ""
      server_url = var.server_url
      scope      = var.scope
      interval   = "PT${var.interval_hours}H"
      secret     = google_secret_manager_secret.invitation[0].id
      # A new number replaces the machine's start file, so it tries the new code.
      invitation = var.invitation_number
    })
  }

  lifecycle {
    precondition {
      condition     = var.image != null
      error_message = "Set image to the container image of the collector."
    }

    ignore_changes = [boot_disk[0].initialize_params[0].image]
  }

  depends_on = [
    google_secret_manager_secret_version.invitation,
    google_secret_manager_secret_iam_member.collector,
    google_artifact_registry_repository_iam_member.collector,
    google_organization_iam_member.collector,
    google_folder_iam_member.collector,
    google_project_iam_member.collector,
  ]
}
