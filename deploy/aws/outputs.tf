output "role_arn" {
  description = "Role for the collector."
  value       = aws_iam_role.collector.arn
}

output "instance_profile_name" {
  description = "Instance profile for EC2, or null when EC2 is not trusted."
  value       = one(aws_iam_instance_profile.collector[*].name)
}

output "view_arn" {
  description = "Resource Explorer view for XGRC_AWS_VIEW_ARN."
  value       = local.view_arn
}

output "log_group" {
  description = "Log of the scheduled collector, with the server key ID to compare. Null without a schedule."
  value       = one(aws_cloudwatch_log_group.collector[*].name)
}
