variable "tenancy_id" {
  description = "OCID of the tenancy. The collector reads all of its compartments and regions."
  type        = string

  validation {
    condition     = can(regex("^ocid1\\.tenancy\\.oc[0-9]{1,3}\\.[a-z0-9-]*\\.[a-z0-9]{20,100}$", var.tenancy_id))
    error_message = "This is not the OCID of a tenancy. It starts with ocid1.tenancy."
  }
}

variable "home_region" {
  description = "Home region of the tenancy, such as eu-frankfurt-1. The machine runs there too."
  type        = string

  validation {
    condition     = can(regex("^[a-z]+(-[a-z]+)+-[0-9]+$", var.home_region))
    error_message = "Write the identifier of the region, such as eu-frankfurt-1."
  }
}

variable "name" {
  description = "Name of the dynamic group, the policy, and everything else that this module creates."
  type        = string
  default     = "xgrc-collector"

  validation {
    condition     = can(regex("^[a-z][a-z0-9-]{2,40}$", var.name))
    error_message = "Use lowercase letters, digits, and hyphens."
  }
}

variable "matching_rule" {
  description = "Rule for a machine or container of your own that runs the collector. Only used without server_url."
  type        = string
  default     = null
}

# --- The machine with the collector. Leave server_url empty to create only the dynamic group and the policy.

variable "server_url" {
  description = "Address of the XGRC server. Creates a small machine that runs the collector."
  type        = string
  default     = null

  validation {
    condition     = var.server_url == null || can(regex("^https://[A-Za-z0-9.-]+(:[0-9]+)?(/[A-Za-z0-9./_-]*)?$", var.server_url))
    error_message = "The address must start with https:// and have no credentials, query, or spaces."
  }
}

variable "image" {
  description = "Container image of the collector, pinned by digest. The registry must give it without a sign-in."
  type        = string
  default     = null

  validation {
    condition     = var.image == null || can(regex("^[A-Za-z0-9./:_-]+@sha256:[0-9a-f]{64}$", var.image))
    error_message = "Pin the image by its digest: <image>@sha256:<digest>."
  }
}

variable "compartment_id" {
  description = "OCID of the compartment for the machine. One that has nothing else in it is best."
  type        = string
  default     = null

  validation {
    condition     = var.compartment_id == null || can(regex("^ocid1\\.(compartment|tenancy)\\.[a-z0-9.-]+$", var.compartment_id))
    error_message = "This is not the OCID of a compartment. It starts with ocid1.compartment."
  }
}

variable "availability_domain" {
  description = "Number of the availability domain of the machine. Try another one when Oracle is out of capacity."
  type        = number
  default     = 1
}

variable "shape" {
  description = "Shape of the machine. Its processor must match the image: VM.Standard.A1.Flex needs one for Arm."
  type        = string
  default     = "VM.Standard.E4.Flex"
}

variable "subnet_id" {
  description = "Your own subnet with a way to the internet, such as a NAT gateway. By default the module creates one that lets nobody in."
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
  description = "Free-form tags for everything that this module creates."
  type        = map(string)
  default     = {}
}
