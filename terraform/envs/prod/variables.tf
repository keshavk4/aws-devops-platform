variable "project" {
  description = "Short project name used in resource names."
  type        = string
  default     = "relay"
}

variable "environment" {
  description = "Environment name."
  type        = string
  default     = "prod"

  validation {
    condition     = contains(["dev", "prod"], var.environment)
    error_message = "environment must be dev or prod."
  }
}

variable "aws_region" {
  description = "AWS region. ap-south-1 keeps the demo close to an India job search."
  type        = string
  default     = "ap-south-1"
}

variable "vpc_cidr" {
  description = "VPC CIDR."
  type        = string
  default     = "10.30.0.0/16"
}

variable "availability_zones" {
  description = "AZs for the ALB, tasks, and interface endpoints."
  type        = list(string)
  default     = ["ap-south-1a", "ap-south-1b"]
}

variable "acm_certificate_arn" {
  description = "Issued ACM certificate ARN in aws_region. DNS validation is out of band."
  type        = string
}

variable "public_base_url" {
  description = "Public origin embedded in short URLs. No trailing slash."
  type        = string
  default     = "https://links.example.com"
}

variable "image_tag" {
  description = "Initial immutable image tag. CI owns later task definition revisions."
  type        = string
  default     = "bootstrap"
}

variable "desired_count" {
  description = "Initial number of tasks."
  type        = number
  default     = 2
}

variable "min_capacity" {
  description = "Lower bound for target-tracking autoscaling."
  type        = number
  default     = 2
}

variable "max_capacity" {
  description = "Upper bound for target-tracking autoscaling."
  type        = number
  default     = 4
}

variable "cpu" {
  description = "Fargate CPU units."
  type        = number
  default     = 512
}

variable "memory" {
  description = "Fargate memory in MiB."
  type        = number
  default     = 1024
}

variable "ecr_force_delete" {
  description = "When true, terraform destroy removes images. Prod leaves this false."
  type        = bool
  default     = false
}

variable "alarm_email" {
  description = "Optional address subscribed to the alarm topic. Confirm the email after apply."
  type        = string
  default     = ""
}

variable "alb_5xx_threshold" {
  description = "ALB 5xx count over five minutes that raises an alarm."
  type        = number
  default     = 5
}

variable "state_bucket_name" {
  description = "Remote state bucket from terraform/bootstrap. Scopes the plan role."
  type        = string
}

variable "lock_table_arn" {
  description = "DynamoDB lock table ARN from terraform/bootstrap."
  type        = string
}
