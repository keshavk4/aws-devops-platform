variable "name" {
  description = "Name prefix for the plan and deploy roles."
  type        = string
}

variable "state_bucket_name" {
  description = "Remote state bucket. The plan role can read it."
  type        = string
}

variable "lock_table_arn" {
  description = "DynamoDB lock table. The plan role can take and release the lock."
  type        = string
}

variable "ecr_repository_arn" {
  description = "Repository the deploy role may push to."
  type        = string
}

variable "ecs_service_arn" {
  description = "Service the deploy role may update."
  type        = string
}

variable "execution_role_arn" {
  description = "Execution role the deploy role may pass to ECS."
  type        = string
}

variable "task_role_arn" {
  description = "Task role the deploy role may pass to ECS."
  type        = string
}
