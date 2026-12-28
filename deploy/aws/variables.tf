variable "name" {
  description = "Name of the role and of everything else that this module creates."
  type        = string
  default     = "xgrc-collector"
}

variable "regions" {
  description = "Every region you use. The first one holds the view with the resources of all regions."
  type        = list(string)

  validation {
    condition     = length(var.regions) > 0 && length(distinct(var.regions)) == length(var.regions)
    error_message = "List every region once."
  }
}

variable "resource_explorer_view_arn" {
  description = "An existing Resource Explorer view of the whole account, with tags and without a filter. By default the module creates the indexes and the view."
  type        = string
  default     = null
}

variable "existing_index_regions" {
  description = "Regions that already have a Resource Explorer index. An existing index in the first region must be the aggregator."
  type        = list(string)
  default     = []
}

# --- Scheduled collector. Leave server_url empty to create only the role.

variable "server_url" {
  description = "Address of the XGRC server. Creates a scheduled collector in ECS."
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
    condition     = var.image == null || can(regex("@sha256:[0-9a-f]{64}$", var.image))
    error_message = "Pin the image by its digest: <image>@sha256:<digest>."
  }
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

variable "subnet_ids" {
  description = "Subnets with a route to the internet or a proxy. By default the default VPC of the first region with public addresses."
  type        = list(string)
  default     = []
}

variable "assign_public_ip" {
  description = "Set to true when subnet_ids are public subnets without a NAT gateway."
  type        = bool
  default     = false
}

# --- Collectors that run somewhere else.

variable "trusted_services" {
  description = "Other AWS services that run the collector: ec2.amazonaws.com or pods.eks.amazonaws.com."
  type        = list(string)
  default     = []

  validation {
    condition     = length(setsubtract(var.trusted_services, ["ec2.amazonaws.com", "pods.eks.amazonaws.com"])) == 0
    error_message = "Only EC2 and EKS Pod Identity can be trusted here. The module trusts ECS when it creates the schedule."
  }
}

variable "irsa" {
  description = "The Kubernetes service account that runs the collector in EKS, for IAM roles for service accounts."
  type = object({
    oidc_provider_arn = string
    namespace         = string
    service_account   = string
  })
  default = null

  validation {
    condition     = var.irsa == null || !can(regex("[*?]", "${var.irsa.namespace}${var.irsa.service_account}"))
    error_message = "Name one exact namespace and service account."
  }
}

variable "roles_anywhere" {
  description = "The certificate that an on-premises collector uses with IAM Roles Anywhere."
  type = object({
    trust_anchor_arn    = string
    certificate_subject = string
  })
  default = null

  validation {
    condition     = var.roles_anywhere == null || !can(regex("[*?]", var.roles_anywhere.certificate_subject))
    error_message = "Name one exact certificate common name."
  }
}

variable "tags" {
  description = "Tags for the created resources."
  type        = map(string)
  default     = {}
}
