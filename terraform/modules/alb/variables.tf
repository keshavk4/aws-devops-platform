variable "name" {
  description = "Name prefix. The load balancer and target group use this name."
  type        = string
}

variable "vpc_id" {
  description = "VPC for the load balancer and target group."
  type        = string
}

variable "public_subnet_ids" {
  description = "Public subnets. Two AZs minimum."
  type        = list(string)
}

variable "certificate_arn" {
  description = "Issued ACM certificate in the same region as the load balancer."
  type        = string
}

variable "logs_kms_key_arn" {
  description = "CMK for the S3 access-log archive. ALB access logs themselves stay on SSE-S3, which is the only mode ELB supports."
  type        = string
}
