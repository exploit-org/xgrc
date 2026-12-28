terraform {
  # Older versions would store the invitation code in the state.
  required_version = ">= 1.11"

  required_providers {
    aws = {
      source  = "hashicorp/aws"
      version = ">= 6.0"
    }
  }
}

data "aws_caller_identity" "current" {}

data "aws_partition" "current" {}

locals {
  scheduled   = var.server_url != null
  main_region = var.regions[0]
  account     = data.aws_caller_identity.current.account_id
  partition   = data.aws_partition.current.partition

  permissions = jsondecode(templatefile("${path.module}/permissions.json", {
    account   = local.account
    partition = local.partition
    view      = local.view_arn
  }))

  oidc_issuer = var.irsa == null ? "" : split(":oidc-provider/", var.irsa.oidc_provider_arn)[1]
}

data "aws_iam_policy_document" "trust" {
  dynamic "statement" {
    for_each = contains(var.trusted_services, "ec2.amazonaws.com") ? [1] : []

    content {
      sid     = "Ec2"
      actions = ["sts:AssumeRole"]

      principals {
        type        = "Service"
        identifiers = ["ec2.amazonaws.com"]
      }
    }
  }

  dynamic "statement" {
    for_each = local.scheduled ? [1] : []

    content {
      sid     = "EcsTasks"
      actions = ["sts:AssumeRole"]

      principals {
        type        = "Service"
        identifiers = ["ecs-tasks.amazonaws.com"]
      }

      # Only tasks of this account, so ECS cannot be tricked into using the role for somebody else.
      condition {
        test     = "StringEquals"
        variable = "aws:SourceAccount"
        values   = [local.account]
      }
    }
  }

  dynamic "statement" {
    for_each = contains(var.trusted_services, "pods.eks.amazonaws.com") ? [1] : []

    content {
      sid     = "PodIdentity"
      actions = ["sts:AssumeRole", "sts:TagSession"]

      principals {
        type        = "Service"
        identifiers = ["pods.eks.amazonaws.com"]
      }

      condition {
        test     = "StringEquals"
        variable = "aws:SourceAccount"
        values   = [local.account]
      }
    }
  }

  dynamic "statement" {
    for_each = var.irsa == null ? [] : [var.irsa]

    content {
      sid     = "ServiceAccount"
      actions = ["sts:AssumeRoleWithWebIdentity"]

      principals {
        type        = "Federated"
        identifiers = [statement.value.oidc_provider_arn]
      }

      condition {
        test     = "StringEquals"
        variable = "${local.oidc_issuer}:aud"
        values   = ["sts.amazonaws.com"]
      }

      condition {
        test     = "StringEquals"
        variable = "${local.oidc_issuer}:sub"
        values   = ["system:serviceaccount:${statement.value.namespace}:${statement.value.service_account}"]
      }
    }
  }

  dynamic "statement" {
    for_each = var.roles_anywhere == null ? [] : [var.roles_anywhere]

    content {
      sid     = "RolesAnywhere"
      actions = ["sts:AssumeRole", "sts:SetSourceIdentity", "sts:TagSession"]

      principals {
        type        = "Service"
        identifiers = ["rolesanywhere.amazonaws.com"]
      }

      condition {
        test     = "ArnEquals"
        variable = "aws:SourceArn"
        values   = [statement.value.trust_anchor_arn]
      }

      condition {
        test     = "StringEquals"
        variable = "aws:PrincipalTag/x509Subject/CN"
        values   = [statement.value.certificate_subject]
      }
    }
  }
}

resource "aws_iam_role" "collector" {
  name                 = var.name
  description          = "Lets the XGRC collector read security settings. It cannot read data or change anything."
  assume_role_policy   = data.aws_iam_policy_document.trust.json
  max_session_duration = 3600
  tags                 = var.tags

  lifecycle {
    precondition {
      condition     = local.scheduled || length(var.trusted_services) > 0 || var.irsa != null || var.roles_anywhere != null
      error_message = "Set server_url, trusted_services, irsa, or roles_anywhere. Otherwise nobody can use the role."
    }
  }
}

# permissions.json has the reason for each action.
resource "aws_iam_role_policy" "collector" {
  name = "read-configuration"
  role = aws_iam_role.collector.id
  policy = jsonencode({
    Version = "2012-10-17"
    Statement = [for permission in local.permissions : merge(
      { Effect = "Allow", Action = permission.action, Resource = permission.resource },
      can(permission.operation) ? {
        Condition = { StringEquals = { "resource-explorer-2:Operation" = permission.operation } }
      } : {}
    )]
  })
}

resource "aws_iam_instance_profile" "collector" {
  count = contains(var.trusted_services, "ec2.amazonaws.com") ? 1 : 0
  name  = var.name
  role  = aws_iam_role.collector.name
  tags  = var.tags
}
