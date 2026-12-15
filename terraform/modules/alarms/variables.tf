variable "name" {
  description = "Alarm name prefix."
  type        = string
}

variable "sns_topic_arn" {
  description = "Topic that receives ALARM and OK notifications."
  type        = string
}

variable "alb_arn_suffix" {
  description = "ALB ARN suffix."
  type        = string
}

variable "target_group_arn_suffix" {
  description = "Target group ARN suffix."
  type        = string
}

variable "cluster_name" {
  description = "ECS cluster name."
  type        = string
}

variable "service_name" {
  description = "ECS service name."
  type        = string
}

variable "alb_5xx_threshold" {
  description = "ALB 5xx count over five minutes that pages."
  type        = number
  default     = 5
}
