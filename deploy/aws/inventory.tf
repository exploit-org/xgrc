# The list of resources. An index finds the resources of one region, and the aggregator copies all of them.

locals {
  creates_view = var.resource_explorer_view_arn == null
  view_arn     = local.creates_view ? one(aws_resourceexplorer2_view.inventory[*].arn) : var.resource_explorer_view_arn

  # Global resources such as CloudFront distributions belong to no region that you list, so us-east-1 is always there.
  global_regions = local.partition == "aws" ? ["us-east-1"] : []
  local_regions  = setsubtract(concat(var.regions, local.global_regions), concat([local.main_region], var.existing_index_regions))
}

resource "aws_resourceexplorer2_index" "local" {
  for_each = local.creates_view ? local.local_regions : []
  region   = each.value
  type     = "LOCAL"
  tags     = var.tags
}

resource "aws_resourceexplorer2_index" "aggregator" {
  count  = local.creates_view && !contains(var.existing_index_regions, local.main_region) ? 1 : 0
  region = local.main_region
  type   = "AGGREGATOR"
  tags   = var.tags
}

resource "aws_resourceexplorer2_view" "inventory" {
  count  = local.creates_view ? 1 : 0
  region = local.main_region
  name   = var.name
  tags   = var.tags

  # The collector copies only the tags Name, Owner, Environment, and Application.
  included_property {
    name = "tags"
  }

  depends_on = [aws_resourceexplorer2_index.aggregator]
}
