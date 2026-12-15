output "cluster_name" {
  description = "ECS cluster name."
  value       = aws_ecs_cluster.this.name
}

output "cluster_arn" {
  description = "ECS cluster ARN."
  value       = aws_ecs_cluster.this.arn
}

output "service_name" {
  description = "ECS service name."
  value       = aws_ecs_service.this.name
}

output "service_arn" {
  description = "ECS service ARN."
  value       = aws_ecs_service.this.id
}

output "task_security_group_id" {
  description = "Task security group."
  value       = aws_security_group.tasks.id
}

output "task_definition_family" {
  description = "Task definition family. CI registers new revisions in this family."
  value       = aws_ecs_task_definition.this.family
}
