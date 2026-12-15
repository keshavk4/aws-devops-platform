output "key_arn" {
  description = "CMK ARN."
  value       = aws_kms_key.this.arn
}

output "key_id" {
  description = "CMK ID."
  value       = aws_kms_key.this.key_id
}

output "alias_name" {
  description = "Alias name, including the alias/ prefix."
  value       = aws_kms_alias.this.name
}
