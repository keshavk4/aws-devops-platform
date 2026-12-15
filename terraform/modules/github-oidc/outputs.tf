output "plan_role_arn" {
  description = "Role for terraform plan from pull requests and main."
  value       = aws_iam_role.plan.arn
}

output "deploy_role_arn" {
  description = "Role for image deploy from main."
  value       = aws_iam_role.deploy.arn
}
