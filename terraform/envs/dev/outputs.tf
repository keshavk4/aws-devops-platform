output "alb_dns_name" {
  description = "Point DNS at this name after the ACM certificate is issued."
  value       = module.alb.alb_dns_name
}

output "ecr_repository_url" {
  description = "Push the bootstrap image here before the service can become healthy."
  value       = module.ecr.repository_url
}

output "ecs_cluster_name" {
  description = "Cluster the deploy workflow updates."
  value       = module.ecs.cluster_name
}

output "ecs_service_name" {
  description = "Service the deploy workflow updates."
  value       = module.ecs.service_name
}

output "ecs_task_definition_family" {
  description = "Task definition family CI registers revisions in."
  value       = module.ecs.task_definition_family
}

output "dynamodb_table_name" {
  description = "Links table."
  value       = module.dynamodb.table_name
}

output "log_group_name" {
  description = "Application log group."
  value       = module.observability.log_group_name
}

output "alarm_topic_arn" {
  description = "SNS topic for the four service alarms."
  value       = module.observability.sns_topic_arn
}

output "github_plan_role_arn" {
  description = "Set this as the AWS_PLAN_ROLE_ARN GitHub variable."
  value       = module.github_oidc.plan_role_arn
}

output "github_deploy_role_arn" {
  description = "Set this as the AWS_DEPLOY_ROLE_ARN GitHub variable."
  value       = module.github_oidc.deploy_role_arn
}
