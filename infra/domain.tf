# Optional own domain with free HTTPS. Set var.domain (for example "ambaracouture.com"):
# Terraform creates a Route 53 zone, an ACM certificate validated through DNS, and
# records for the bare domain and www pointing at the load balancer.
# After the first apply, copy the `nameservers` output into your registrar's settings.
# With dns_zone = false the domain's DNS stays at the registrar (for example Namecheap):
# no Route 53 zone is made, and domain_cert_arn names a certificate validated there.

locals {
  has_domain = var.domain != "" && var.dns_zone
}

resource "aws_route53_zone" "site" {
  count = local.has_domain ? 1 : 0
  name  = var.domain
}

resource "aws_acm_certificate" "site" {
  count                     = local.has_domain ? 1 : 0
  domain_name               = var.domain
  subject_alternative_names = ["www.${var.domain}"]
  validation_method         = "DNS"
  lifecycle {
    create_before_destroy = true
  }
}

resource "aws_route53_record" "cert" {
  for_each = local.has_domain ? {
    for o in aws_acm_certificate.site[0].domain_validation_options : o.domain_name => o
  } : {}
  zone_id         = aws_route53_zone.site[0].zone_id
  name            = each.value.resource_record_name
  type            = each.value.resource_record_type
  records         = [each.value.resource_record_value]
  ttl             = 300
  allow_overwrite = true
}

# Waits until the registrar points at Route 53 and AWS issues the certificate.
resource "aws_acm_certificate_validation" "site" {
  count                   = local.has_domain ? 1 : 0
  certificate_arn         = aws_acm_certificate.site[0].arn
  validation_record_fqdns = [for r in aws_route53_record.cert : r.fqdn]
  timeouts {
    create = "2h"
  }
}

resource "aws_route53_record" "site" {
  for_each = local.has_domain ? toset([var.domain, "www.${var.domain}"]) : toset([])
  zone_id  = aws_route53_zone.site[0].zone_id
  name     = each.value
  type     = "A"
  alias {
    name                   = aws_lb.main.dns_name
    zone_id                = aws_lb.main.zone_id
    evaluate_target_health = true
  }
}

output "nameservers" {
  description = "Paste these four into your domain registrar's custom nameserver settings."
  value       = local.has_domain ? aws_route53_zone.site[0].name_servers : []
}
