variable "subscription_id" {
  description = "Subscription for the collector itself."
  type        = string
}

variable "subscriptions" {
  description = "The only subscriptions to read. By default the collector reads the whole tenant, also new subscriptions."
  type        = list(string)
  default     = []

  validation {
    condition     = alltrue([for id in var.subscriptions : can(regex("^[0-9a-fA-F]{8}(-[0-9a-fA-F]{4}){3}-[0-9a-fA-F]{12}$", id))])
    error_message = "Use the IDs of the subscriptions and not their names."
  }
}

variable "read_app_secrets" {
  description = "Also read the age of app secrets in Microsoft Entra. Only a privileged role administrator can allow this."
  type        = bool
  default     = true
}

variable "name" {
  description = "Name of the resource group and of everything else that this module creates."
  type        = string
  default     = "xgrc-collector"
}

variable "location" {
  description = "Region of the machine."
  type        = string
  default     = "westeurope"
}

# --- The machine with the collector. Leave server_url empty to create only the identity and the role.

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

variable "registry_resource_group" {
  description = "Resource group of your Azure Container Registry, so that the machine may pull from it."
  type        = string
  default     = null
}

variable "ssh_public_key" {
  description = "Azure creates no machine without a public key. Nobody can use it, because the machine accepts no connections."
  type        = string
  default     = null
}

variable "machine_size" {
  description = "Size of the machine."
  type        = string
  default     = "Standard_B1s"
}

variable "encryption_at_host" {
  description = "Also encrypt the temporary disk. Turn on the feature EncryptionAtHost in the subscription first."
  type        = bool
  default     = false
}

variable "subnet_id" {
  description = "Your own subnet with a way to the internet. By default the module creates one that lets nobody in."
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

variable "tags" {
  description = "Tags for the created resources."
  type        = map(string)
  default     = {}
}
