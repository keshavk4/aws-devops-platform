output "state_bucket_name" {
  description = "Pass this as state_bucket_name in each environment."
  value       = aws_s3_bucket.state.id
}

output "lock_table_arn" {
  description = "Pass this as lock_table_arn in each environment."
  value       = aws_dynamodb_table.lock.arn
}

output "github_oidc_provider_arn" {
  description = "Account-wide GitHub OIDC provider. Environment roles trust this ARN."
  value       = aws_iam_openid_connect_provider.github.arn
}
