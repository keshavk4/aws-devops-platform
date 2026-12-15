variable "name" {
  description = "Name prefix."
  type        = string
}

variable "region" {
  description = "Region embedded in the endpoint service name."
  type        = string
}

variable "vpc_id" {
  description = "VPC that owns the endpoints."
  type        = string
}

variable "private_subnet_ids" {
  description = "Subnets for interface endpoints. One per AZ used by tasks."
  type        = list(string)
}

variable "private_route_table_ids" {
  description = "Route tables that receive the S3 and DynamoDB gateway endpoints."
  type        = list(string)
}
