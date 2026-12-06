output "site_url" {
  value = local.site_url
}

output "github_role_arn" {
  description = "Set as the AWS_DEPLOY_ROLE_ARN repository variable in GitHub."
  value       = aws_iam_role.github_deploy.arn
}

output "admin_login" {
  description = "Admin email. Read the password with: aws secretsmanager get-secret-value --secret-id ambara/app"
  value       = var.admin_email
}

output "ecr" {
  value = { for k, r in aws_ecr_repository.app : k => r.repository_url }
}
