output "table_name" {
  description = "Links table name."
  value       = aws_dynamodb_table.links.name
}

output "table_arn" {
  description = "Links table ARN."
  value       = aws_dynamodb_table.links.arn
}
