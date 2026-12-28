# A short task that starts, reads the settings once, sends the evidence, and ends. Nothing listens for connections.

locals {
  one_if_scheduled = local.scheduled ? 1 : 0
  uses_default_vpc = local.scheduled && length(var.subnet_ids) == 0
  subnet_ids       = local.uses_default_vpc ? one(data.aws_subnets.default[*].ids) : var.subnet_ids
  server_port      = local.scheduled ? tonumber(try(regex("^https://[^/:]+:([0-9]+)", var.server_url)[0], 443)) : 443
  collector_user   = 185
  key_file         = "/keys/collector.key"
  java             = "java -XX:-UsePerfData -Dslf4j.internal.verbosity=ERROR -cp '/deployments/lib/*' org.exploit.xgrc.collector.aws.Application"

  # The code goes through standard input: arguments are visible to other processes.
  # printf is a part of the shell, so it is not a separate process either.
  connect = <<-SHELL
    if [ ! -s ${local.key_file}.enrollment.json ]; then
      printf '%s' "$XGRC_INVITATION" | ${local.java} enroll || exit 1
    fi
  SHELL
  collect = "unset XGRC_INVITATION; exec ${local.java} once"

  # Set only for an image in Amazon ECR.
  ecr_image = try(regex("^([0-9]{12})\\.dkr\\.ecr\\.([a-z0-9-]+)\\.amazonaws\\.com[.a-z]*/([^@:]+)", var.image), null)
}

# --- The signing key. The collector creates it here, and it never leaves this file system.

resource "aws_efs_file_system" "keys" {
  count     = local.one_if_scheduled
  region    = local.main_region
  encrypted = true
  tags      = merge(var.tags, { Name = var.name })
}

resource "aws_efs_access_point" "keys" {
  count          = local.one_if_scheduled
  region         = local.main_region
  file_system_id = aws_efs_file_system.keys[0].id
  tags           = var.tags

  posix_user {
    uid = local.collector_user
    gid = local.collector_user
  }

  root_directory {
    path = "/collector"

    creation_info {
      owner_uid   = local.collector_user
      owner_gid   = local.collector_user
      permissions = "0700"
    }
  }
}

resource "aws_efs_mount_target" "keys" {
  count           = local.scheduled ? length(local.subnet_ids) : 0
  region          = local.main_region
  file_system_id  = aws_efs_file_system.keys[0].id
  subnet_id       = local.subnet_ids[count.index]
  security_groups = [aws_security_group.keys[0].id]
}

data "aws_iam_policy_document" "keys" {
  count = local.one_if_scheduled

  # Reads the key and, at the first start, creates it. Only through the access point of this collector.
  statement {
    actions   = ["elasticfilesystem:ClientMount", "elasticfilesystem:ClientWrite"]
    resources = [aws_efs_file_system.keys[0].arn]

    condition {
      test     = "StringEquals"
      variable = "elasticfilesystem:AccessPointArn"
      values   = [aws_efs_access_point.keys[0].arn]
    }
  }
}

resource "aws_iam_role_policy" "keys" {
  count  = local.one_if_scheduled
  name   = "own-signing-key"
  role   = aws_iam_role.collector.id
  policy = data.aws_iam_policy_document.keys[0].json
}

# --- The invitation. secret_string_wo is not written to the state.

resource "aws_secretsmanager_secret" "invitation" {
  count                   = local.one_if_scheduled
  region                  = local.main_region
  name_prefix             = "${var.name}-invitation-"
  description             = "One-time code that connects the XGRC collector. Useless after the first start."
  recovery_window_in_days = 0
  tags                    = var.tags
}

resource "aws_secretsmanager_secret_version" "invitation" {
  count                    = local.one_if_scheduled
  region                   = local.main_region
  secret_id                = aws_secretsmanager_secret.invitation[0].id
  secret_string_wo         = var.invitation_code == null ? "none" : var.invitation_code
  secret_string_wo_version = var.invitation_number
}

# --- Network. The task opens connections and accepts none.

data "aws_vpc" "default" {
  count   = local.uses_default_vpc ? 1 : 0
  region  = local.main_region
  default = true
}

data "aws_subnets" "default" {
  count  = local.uses_default_vpc ? 1 : 0
  region = local.main_region

  filter {
    name   = "vpc-id"
    values = [data.aws_vpc.default[0].id]
  }

  # One subnet in each zone, because a file system can have one address in a zone.
  filter {
    name   = "default-for-az"
    values = ["true"]
  }
}

data "aws_subnet" "first" {
  count  = local.one_if_scheduled
  region = local.main_region
  id     = local.subnet_ids[0]
}

resource "aws_security_group" "task" {
  count       = local.one_if_scheduled
  region      = local.main_region
  name        = "${var.name}-task"
  description = "XGRC collector: no inbound connections"
  vpc_id      = data.aws_subnet.first[0].vpc_id
  tags        = var.tags
}

resource "aws_security_group" "keys" {
  count       = local.one_if_scheduled
  region      = local.main_region
  name        = "${var.name}-keys"
  description = "XGRC collector: file system with the signing key"
  vpc_id      = data.aws_subnet.first[0].vpc_id
  tags        = var.tags
}

# AWS APIs and the server have no fixed addresses, so only the ports are limited.
resource "aws_vpc_security_group_egress_rule" "https" {
  for_each          = toset(local.scheduled ? distinct(["443", tostring(local.server_port)]) : [])
  region            = local.main_region
  security_group_id = aws_security_group.task[0].id
  description       = "AWS APIs and the XGRC server"
  cidr_ipv4         = "0.0.0.0/0"
  ip_protocol       = "tcp"
  from_port         = tonumber(each.value)
  to_port           = tonumber(each.value)
}

resource "aws_vpc_security_group_egress_rule" "keys" {
  count                        = local.one_if_scheduled
  region                       = local.main_region
  security_group_id            = aws_security_group.task[0].id
  description                  = "File system with the signing key"
  referenced_security_group_id = aws_security_group.keys[0].id
  ip_protocol                  = "tcp"
  from_port                    = 2049
  to_port                      = 2049
}

resource "aws_vpc_security_group_ingress_rule" "keys" {
  count                        = local.one_if_scheduled
  region                       = local.main_region
  security_group_id            = aws_security_group.keys[0].id
  description                  = "Only the collector"
  referenced_security_group_id = aws_security_group.task[0].id
  ip_protocol                  = "tcp"
  from_port                    = 2049
  to_port                      = 2049
}

# --- The task.

resource "aws_cloudwatch_log_group" "collector" {
  count             = local.one_if_scheduled
  region            = local.main_region
  name              = "/xgrc/${var.name}"
  retention_in_days = 90
  tags              = var.tags
}

resource "aws_ecs_cluster" "collector" {
  count  = local.one_if_scheduled
  region = local.main_region
  name   = var.name
  tags   = var.tags
}

data "aws_iam_policy_document" "ecs_trust" {
  statement {
    actions = ["sts:AssumeRole"]

    principals {
      type        = "Service"
      identifiers = ["ecs-tasks.amazonaws.com"]
    }

    condition {
      test     = "StringEquals"
      variable = "aws:SourceAccount"
      values   = [local.account]
    }
  }
}

# ECS itself uses this role before the collector starts. The collector cannot use it.
resource "aws_iam_role" "start" {
  count              = local.one_if_scheduled
  name               = "${var.name}-start"
  description        = "Lets ECS start the XGRC collector."
  assume_role_policy = data.aws_iam_policy_document.ecs_trust.json
  tags               = var.tags
}

data "aws_iam_policy_document" "start" {
  count = local.one_if_scheduled

  # Passes the one-time code to the task.
  statement {
    actions   = ["secretsmanager:GetSecretValue"]
    resources = [aws_secretsmanager_secret.invitation[0].arn]
  }

  # Writes the log of the task. The part after the group is the log stream, which ECS names at each start.
  statement {
    actions   = ["logs:CreateLogStream", "logs:PutLogEvents"]
    resources = ["${aws_cloudwatch_log_group.collector[0].arn}:*"]
  }

  dynamic "statement" {
    for_each = local.ecr_image == null ? [] : [local.ecr_image]

    # Downloads the image from its repository.
    content {
      actions   = ["ecr:BatchGetImage", "ecr:GetDownloadUrlForLayer", "ecr:BatchCheckLayerAvailability"]
      resources = ["arn:${local.partition}:ecr:${statement.value[1]}:${statement.value[0]}:repository/${statement.value[2]}"]
    }
  }

  dynamic "statement" {
    for_each = local.ecr_image == null ? [] : [1]

    # Signs in to ECR. AWS has no narrower resource for this call.
    content {
      actions   = ["ecr:GetAuthorizationToken"]
      resources = ["*"]
    }
  }
}

resource "aws_iam_role_policy" "start" {
  count  = local.one_if_scheduled
  name   = "start-collector"
  role   = aws_iam_role.start[0].id
  policy = data.aws_iam_policy_document.start[0].json
}

resource "aws_ecs_task_definition" "collector" {
  count                    = local.one_if_scheduled
  region                   = local.main_region
  family                   = var.name
  requires_compatibilities = ["FARGATE"]
  network_mode             = "awsvpc"
  cpu                      = 512
  memory                   = 1024
  execution_role_arn       = aws_iam_role.start[0].arn
  task_role_arn            = aws_iam_role.collector.arn
  tags                     = var.tags

  container_definitions = jsonencode([{
    name                   = "collector"
    image                  = var.image
    essential              = true
    user                   = tostring(local.collector_user)
    readonlyRootFilesystem = true
    entryPoint             = ["/bin/sh", "-c"]
    command                = ["${local.connect}${local.collect}"]
    linuxParameters        = { capabilities = { add = [], drop = ["ALL"] } }
    mountPoints            = [{ sourceVolume = "keys", containerPath = "/keys", readOnly = false }]
    volumesFrom            = []
    systemControls         = []
    secrets                = [{ name = "XGRC_INVITATION", valueFrom = aws_secretsmanager_secret.invitation[0].arn }]

    environment = [
      { name = "XGRC_SERVER_URL", value = var.server_url },
      { name = "XGRC_KEY_FILE", value = local.key_file },
      { name = "XGRC_AWS_REGIONS", value = join(",", var.regions) },
      { name = "XGRC_AWS_VIEW_ARN", value = local.view_arn },
    ]

    logConfiguration = {
      logDriver = "awslogs"
      options = {
        awslogs-group         = aws_cloudwatch_log_group.collector[0].name
        awslogs-region        = local.main_region
        awslogs-stream-prefix = "run"
      }
    }
  }])

  volume {
    name                = "keys"
    configure_at_launch = false

    efs_volume_configuration {
      file_system_id     = aws_efs_file_system.keys[0].id
      transit_encryption = "ENABLED"

      authorization_config {
        access_point_id = aws_efs_access_point.keys[0].id
        iam             = "ENABLED"
      }
    }
  }

  lifecycle {
    precondition {
      condition     = var.image != null
      error_message = "Set image to the container image of the collector."
    }
  }
}

# --- The schedule.

data "aws_iam_policy_document" "scheduler_trust" {
  statement {
    actions = ["sts:AssumeRole"]

    principals {
      type        = "Service"
      identifiers = ["scheduler.amazonaws.com"]
    }

    condition {
      test     = "StringEquals"
      variable = "aws:SourceAccount"
      values   = [local.account]
    }
  }
}

resource "aws_iam_role" "scheduler" {
  count              = local.one_if_scheduled
  name               = "${var.name}-scheduler"
  description        = "Lets EventBridge Scheduler start the XGRC collector and nothing else."
  assume_role_policy = data.aws_iam_policy_document.scheduler_trust.json
  tags               = var.tags
}

data "aws_iam_policy_document" "scheduler" {
  count = local.one_if_scheduled

  # Starts this task in this cluster. The end of the ARN is the revision, which changes with each update.
  statement {
    actions   = ["ecs:RunTask"]
    resources = ["${aws_ecs_task_definition.collector[0].arn_without_revision}:*"]

    condition {
      test     = "ArnEquals"
      variable = "ecs:cluster"
      values   = [aws_ecs_cluster.collector[0].arn]
    }
  }

  # Gives the task its two roles.
  statement {
    actions   = ["iam:PassRole"]
    resources = [aws_iam_role.start[0].arn, aws_iam_role.collector.arn]

    condition {
      test     = "StringEquals"
      variable = "iam:PassedToService"
      values   = ["ecs-tasks.amazonaws.com"]
    }
  }
}

resource "aws_iam_role_policy" "scheduler" {
  count  = local.one_if_scheduled
  name   = "start-collector"
  role   = aws_iam_role.scheduler[0].id
  policy = data.aws_iam_policy_document.scheduler[0].json
}

# Connects the collector and reads everything for the first time. The code works for one hour, and new roles and
# file systems sometimes need minutes, so it tries every five minutes. After success, each start ends at once.
resource "aws_scheduler_schedule" "connect" {
  count               = local.one_if_scheduled
  region              = local.main_region
  name                = "${var.name}-connect"
  schedule_expression = "rate(5 minutes)"
  end_date            = timeadd(timestamp(), "1h")

  flexible_time_window {
    mode = "OFF"
  }

  target {
    arn      = aws_ecs_cluster.collector[0].arn
    role_arn = aws_iam_role.scheduler[0].arn

    input = jsonencode({
      containerOverrides = [{
        name    = "collector"
        command = ["[ -s ${local.key_file}.enrollment.json ] && exit 0\n${local.connect}${local.collect}"]
      }]
    })

    ecs_parameters {
      task_definition_arn = aws_ecs_task_definition.collector[0].arn
      launch_type         = "FARGATE"

      network_configuration {
        subnets          = local.subnet_ids
        security_groups  = [aws_security_group.task[0].id]
        assign_public_ip = local.uses_default_vpc || var.assign_public_ip
      }
    }
  }

  lifecycle {
    ignore_changes       = [end_date]
    replace_triggered_by = [aws_secretsmanager_secret_version.invitation[0].secret_string_wo_version]
  }

  depends_on = [
    aws_efs_mount_target.keys,
    aws_iam_role_policy.collector,
    aws_iam_role_policy.keys,
    aws_iam_role_policy.start,
    aws_iam_role_policy.scheduler,
    aws_vpc_security_group_egress_rule.https,
    aws_vpc_security_group_egress_rule.keys,
    aws_vpc_security_group_ingress_rule.keys,
  ]
}

resource "aws_scheduler_schedule" "collect" {
  count               = local.one_if_scheduled
  region              = local.main_region
  name                = var.name
  schedule_expression = var.interval_hours == 1 ? "rate(1 hour)" : "rate(${var.interval_hours} hours)"
  start_date          = timeadd(timestamp(), "1h")

  flexible_time_window {
    mode = "OFF"
  }

  target {
    arn      = aws_ecs_cluster.collector[0].arn
    role_arn = aws_iam_role.scheduler[0].arn

    ecs_parameters {
      task_definition_arn = aws_ecs_task_definition.collector[0].arn
      launch_type         = "FARGATE"

      network_configuration {
        subnets          = local.subnet_ids
        security_groups  = [aws_security_group.task[0].id]
        assign_public_ip = local.uses_default_vpc || var.assign_public_ip
      }
    }
  }

  lifecycle {
    ignore_changes = [start_date]
  }

  depends_on = [aws_scheduler_schedule.connect]
}
