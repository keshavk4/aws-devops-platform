variable "name" {
  description = "Name prefix, for example relay-dev."
  type        = string
}

variable "cidr_block" {
  description = "VPC CIDR. Public subnets use the first /24s; private subnets use +10."
  type        = string
}

variable "availability_zones" {
  description = "At least two AZs. The ALB requires two."
  type        = list(string)

  validation {
    condition     = length(var.availability_zones) >= 2
    error_message = "Provide at least two availability zones."
  }
}

variable "kms_key_arn" {
  description = "CMK used to encrypt the VPC flow log group."
  type        = string
}

variable "flow_log_retention_days" {
  description = "Flow log retention. 365 satisfies the usual log-retention baseline."
  type        = number
  default     = 365
}
