variable "region" {
  description = "AWS region. Sydney: the only region this AWS account's organization allows."
  type        = string
  default     = "ap-southeast-2"
}

variable "name" {
  type    = string
  default = "ambara"
}

variable "github_repo" {
  description = "owner/repo allowed to deploy through GitHub Actions (OIDC, no stored keys)."
  type        = string
  default     = "AnkitSinghKushwah10/ambara-2"
}

variable "github_oidc_repo" {
  description = "Repo as it appears in GitHub's OIDC subject: OWNER@OWNER_ID/REPO@REPO_ID."
  type        = string
  default     = "AnkitSinghKushwah10@335514964/ambara-2@1484964113"
}

variable "cdn" {
  description = "Put CloudFront in front of the shop for free HTTPS on a cloudfront.net address."
  type        = bool
  default     = true
}

variable "domain" {
  description = "Your own domain, for example ambaracouture.com. Empty keeps the load balancer address and plain HTTP."
  type        = string
  default     = ""
}

variable "dns_zone" {
  description = "Create a Route 53 zone for var.domain. Set false to keep DNS at your registrar and pass domain_cert_arn."
  type        = bool
  default     = true
}

variable "domain_cert_arn" {
  description = "Optional ACM certificate ARN, only if you bring your own certificate instead of using var.domain."
  type        = string
  default     = ""
}

variable "site_url" {
  description = "Public address of the shop (canonical links, emails). Leave empty to use the load balancer address."
  type        = string
  default     = ""
}

variable "admin_email" {
  type    = string
  default = "admin@ambara.example"
}

variable "smtp_url" {
  description = "SMTP connection string for password-reset emails, for example Amazon SES SMTP. Empty disables email."
  type        = string
  default     = ""
  sensitive   = true
}

variable "mail_from" {
  type    = string
  default = "Ambara <care@ambara.example>"
}

variable "seed_demo" {
  description = "Load the demo catalogue on first start."
  type        = bool
  default     = true
}

# Auto scaling limits. Each task is 0.5 vCPU / 1 GB.
variable "api_min" {
  type    = number
  default = 1
}
variable "api_max" {
  type    = number
  default = 6
}
variable "web_min" {
  type    = number
  default = 1
}
variable "web_max" {
  type    = number
  default = 6
}

variable "db_image" {
  description = "Postgres container image for the database service."
  type        = string
  default     = "postgres:17-alpine"
}
