#!/usr/bin/env bash
# One-time setup: creates the S3 bucket that stores Terraform state, then initialises Terraform.
# Needs AWS credentials (for example AWS_PROFILE=ambara) and terraform on PATH.
set -euo pipefail
cd "$(dirname "$0")"
REGION="${AWS_REGION:-ap-southeast-2}"
ACCOUNT="$(aws sts get-caller-identity --query Account --output text)"
BUCKET="ambara-tfstate-${ACCOUNT}"

if ! aws s3api head-bucket --bucket "$BUCKET" 2>/dev/null; then
  aws s3api create-bucket --bucket "$BUCKET" --region "$REGION" \
    --create-bucket-configuration LocationConstraint="$REGION"
  aws s3api put-bucket-versioning --bucket "$BUCKET" --versioning-configuration Status=Enabled
  aws s3api put-public-access-block --bucket "$BUCKET" --public-access-block-configuration \
    BlockPublicAcls=true,IgnorePublicAcls=true,BlockPublicPolicy=true,RestrictPublicBuckets=true
  aws s3api put-bucket-encryption --bucket "$BUCKET" --server-side-encryption-configuration \
    '{"Rules":[{"ApplyServerSideEncryptionByDefault":{"SSEAlgorithm":"AES256"}}]}'
fi

terraform init -input=false -backend-config="bucket=${BUCKET}" -backend-config="region=${REGION}"
echo "State bucket: ${BUCKET}. Next: terraform plan -out=tfplan && terraform apply tfplan"
