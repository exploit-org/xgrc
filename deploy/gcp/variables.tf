variable "project" {
  description = "ID of the project for the collector and its service account. A project of its own is best."
  type        = string
}

variable "scope" {
  description = "What the collector reads, with everything below it: organizations/<number>, folders/<number>, or projects/<id>."
  type        = string

  validation {
    condition     = can(regex("^((organizations|folders)/[0-9]+|projects/[a-z][a-z0-9.:-]{4,61}[a-z0-9])$", var.scope))
    error_message = "Write organizations/123456789012, folders/123456789012, or projects/my-shop."
  }
}

variable "organization_id" {
  description = "Number of the organization. Only needed when scope is a folder."
  type        = string
  default     = null
}

variable "name" {
  description = "Name of the service account and of everything else that this module creates."
  type        = string
  default     = "xgrc-collector"
}

variable "role_id" {
  description = "ID of the custom role. Google blocks the ID of a deleted role for up to 37 days, so choose another one after a deletion."
  type        = string
  default     = "xgrcCollector"
}

# --- The machine with the collector. Leave server_url empty to create only the service account and the role.

variable "server_url" {
  description = "Address of the XGRC server. Creates a small machine that runs the collector."
  type        = string
  default     = null

  validation {
    condition     = var.server_url == null || can(regex("^https://[A-Za-z0-9.-]+(:[0-9]+)?(/[A-Za-z0-9./_-]*)?$", var.server_url))
    error_message = "The address must start with https:// and have no credentials, query, or spaces."
  }
}

variable "invitation_code" {
  description = "The one-time code from the server. Terraform keeps it neither in the state nor in a plan."
  type        = string
  default     = null
  ephemeral   = true
  sensitive   = true

  validation {
    condition     = var.invitation_code == null || can(regex("^[!-~]{8,256}$", var.invitation_code))
    error_message = "This is not an invitation code. Copy it again without spaces."
  }
}

variable "invitation_number" {
  description = "Raise it by one to use a new code when the first one expired."
  type        = number
  default     = 1
}

variable "image" {
  description = "Container image of the collector, pinned by digest."
  type        = string
  default     = null

  validation {
    condition     = var.image == null || can(regex("^[A-Za-z0-9./:_-]+@sha256:[0-9a-f]{64}$", var.image))
    error_message = "Pin the image by its digest: <image>@sha256:<digest>."
  }
}

variable "region" {
  description = "Region of the machine."
  type        = string
  default     = "europe-west1"
}

variable "zone" {
  description = "Zone of the machine, in this region."
  type        = string
  default     = "europe-west1-b"
}

variable "subnetwork" {
  description = "Your own subnetwork with a way to the internet, such as Cloud NAT. By default the module creates one that lets nobody in."
  type        = string
  default     = null
}

variable "interval_hours" {
  description = "Hours between two reads."
  type        = number
  default     = 6

  validation {
    condition     = var.interval_hours >= 1 && var.interval_hours <= 24
    error_message = "Evidence expires after two days, so read at least once a day."
  }
}

variable "labels" {
  description = "Labels for the machine and its disk."
  type        = map(string)
  default     = {}
}
