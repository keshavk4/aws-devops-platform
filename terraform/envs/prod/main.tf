locals {
  name = "${var.project}-${var.environment}"
}

module "kms" {
  source = "../../modules/kms"

  name        = local.name
  description = "Encrypts ${local.name} logs, images, the links table, and the alarm topic."
}

module "vpc" {
  source = "../../modules/vpc"

  name               = local.name
  cidr_block         = var.vpc_cidr
  availability_zones = var.availability_zones
  kms_key_arn        = module.kms.key_arn
}

module "endpoints" {
  source = "../../modules/vpc-endpoints"

  name                    = local.name
  region                  = var.aws_region
  vpc_id                  = module.vpc.vpc_id
  private_subnet_ids      = module.vpc.private_subnet_ids
  private_route_table_ids = module.vpc.private_route_table_ids
}

module "ecr" {
  source = "../../modules/ecr"

  name         = local.name
  kms_key_arn  = module.kms.key_arn
  force_delete = var.ecr_force_delete
}

module "dynamodb" {
  source = "../../modules/dynamodb"

  name        = local.name
  kms_key_arn = module.kms.key_arn
}

module "observability" {
  source = "../../modules/observability"

  name        = local.name
  kms_key_arn = module.kms.key_arn
  alarm_email = var.alarm_email
}

module "alb" {
  source = "../../modules/alb"

  name              = local.name
  vpc_id            = module.vpc.vpc_id
  public_subnet_ids = module.vpc.public_subnet_ids
  certificate_arn   = var.acm_certificate_arn
  logs_kms_key_arn  = module.kms.key_arn
}

module "iam" {
  source = "../../modules/iam"

  name               = local.name
  region             = var.aws_region
  ecr_repository_arn = module.ecr.repository_arn
  log_group_arn      = module.observability.log_group_arn
  dynamodb_table_arn = module.dynamodb.table_arn
  kms_key_arn        = module.kms.key_arn
}

module "ecs" {
  source = "../../modules/ecs"

  name                = local.name
  region              = var.aws_region
  vpc_id              = module.vpc.vpc_id
  vpc_cidr            = module.vpc.vpc_cidr
  private_subnet_ids  = module.vpc.private_subnet_ids
  target_group_arn    = module.alb.target_group_arn
  image               = "${module.ecr.repository_url}:${var.image_tag}"
  execution_role_arn  = module.iam.execution_role_arn
  task_role_arn       = module.iam.task_role_arn
  log_group_name      = module.observability.log_group_name
  dynamodb_table_name = module.dynamodb.table_name
  public_base_url     = var.public_base_url
  cpu                 = var.cpu
  memory              = var.memory
  desired_count       = var.desired_count
  min_capacity        = var.min_capacity
  max_capacity        = var.max_capacity
}

module "alarms" {
  source = "../../modules/alarms"

  name                    = local.name
  sns_topic_arn           = module.observability.sns_topic_arn
  alb_arn_suffix          = module.alb.alb_arn_suffix
  target_group_arn_suffix = module.alb.target_group_arn_suffix
  cluster_name            = module.ecs.cluster_name
  service_name            = module.ecs.service_name
  alb_5xx_threshold       = var.alb_5xx_threshold
}

module "github_oidc" {
  source = "../../modules/github-oidc"

  name               = local.name
  state_bucket_name  = var.state_bucket_name
  lock_table_arn     = var.lock_table_arn
  ecr_repository_arn = module.ecr.repository_arn
  ecs_service_arn    = module.ecs.service_arn
  execution_role_arn = module.iam.execution_role_arn
  task_role_arn      = module.iam.task_role_arn
}

resource "aws_vpc_security_group_ingress_rule" "tasks_from_alb" {
  security_group_id            = module.ecs.task_security_group_id
  description                  = "Application traffic from the ALB"
  referenced_security_group_id = module.alb.security_group_id
  from_port                    = 8080
  to_port                      = 8080
  ip_protocol                  = "tcp"
}

resource "aws_vpc_security_group_egress_rule" "alb_to_tasks" {
  security_group_id            = module.alb.security_group_id
  description                  = "Forward to Relay tasks"
  referenced_security_group_id = module.ecs.task_security_group_id
  from_port                    = 8080
  to_port                      = 8080
  ip_protocol                  = "tcp"
}

resource "aws_vpc_security_group_ingress_rule" "endpoints_from_tasks" {
  security_group_id            = module.endpoints.security_group_id
  description                  = "HTTPS from Relay tasks"
  referenced_security_group_id = module.ecs.task_security_group_id
  from_port                    = 443
  to_port                      = 443
  ip_protocol                  = "tcp"
}

resource "aws_vpc_security_group_egress_rule" "tasks_to_endpoints" {
  security_group_id            = module.ecs.task_security_group_id
  description                  = "HTTPS to interface VPC endpoints"
  referenced_security_group_id = module.endpoints.security_group_id
  from_port                    = 443
  to_port                      = 443
  ip_protocol                  = "tcp"
}
