output "vpc_id" {
  description = "VPC ID."
  value       = aws_vpc.this.id
}

output "vpc_cidr" {
  description = "VPC CIDR."
  value       = aws_vpc.this.cidr_block
}

output "public_subnet_ids" {
  description = "Subnets for the public ALB."
  value       = aws_subnet.public[*].id
}

output "private_subnet_ids" {
  description = "Subnets for Fargate tasks and interface endpoints."
  value       = aws_subnet.private[*].id
}

output "private_route_table_ids" {
  description = "Private route tables. Gateway endpoints attach here."
  value       = [aws_route_table.private.id]
}

output "flow_log_group_arn" {
  description = "Flow log group ARN."
  value       = aws_cloudwatch_log_group.flow.arn
}
