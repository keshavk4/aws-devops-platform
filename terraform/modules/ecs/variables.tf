variable "name" {
  description = "Cluster, service, and task family name."
  type        = string
}

variable "region" {
  description = "Region for awslogs and the S3/DynamoDB prefix lists."
  type        = string
}

variable "vpc_id" {
  description = "VPC for the task security group."
  type        = string
}

variable "vpc_cidr" {
  description = "VPC CIDR. DNS egress is limited to this range."
  type        = string
}

variable "private_subnet_ids" {
  description = "Subnets for tasks. Tasks do not receive public IPs."
  type        = list(string)
}

variable "target_group_arn" {
  description = "ALB target group."
  type        = string
}

variable "image" {
  description = "Initial image. CI registers later revisions; the service ignores task definition drift."
  type        = string
}

variable "execution_role_arn" {
  description = "ECS execution role."
  type        = string
}

variable "task_role_arn" {
  description = "ECS task role."
  type        = string
}

variable "log_group_name" {
  description = "CloudWatch log group name."
  type        = string
}

variable "dynamodb_table_name" {
  description = "Links table name passed to the container."
  type        = string
}

variable "public_base_url" {
  description = "Origin written into short URLs."
  type        = string
}

variable "cpu" {
  description = "Fargate CPU units."
  type        = number
}

variable "memory" {
  description = "Fargate memory in MiB."
  type        = number
}

variable "desired_count" {
  description = "Initial desired count. Autoscaling may change it; Terraform ignores later drift."
  type        = number
}

variable "min_capacity" {
  description = "Autoscaling minimum."
  type        = number
}

variable "max_capacity" {
  description = "Autoscaling maximum."
  type        = number
}
