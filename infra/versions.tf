terraform {
  required_version = ">= 1.6"
  required_providers {
    aws    = { source = "hashicorp/aws", version = "~> 6.0" }
    random = { source = "hashicorp/random", version = "~> 3.6" }
  }
  # State lives in S3 so the same infrastructure can be planned from any machine.
  # Run ./infra/bootstrap.sh once to create the bucket, then `terraform init`.
  backend "s3" {
    key          = "ambara/terraform.tfstate"
    use_lockfile = true
    encrypt      = true
  }
}

provider "aws" {
  region = var.region
  default_tags {
    tags = { Project = "ambara", ManagedBy = "terraform" }
  }
}
