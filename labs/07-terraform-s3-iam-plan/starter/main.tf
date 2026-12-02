terraform {
  required_version = ">= 1.7.0"

  required_providers {
    aws = {
      source  = "hashicorp/aws"
      version = "~> 5.70"
    }
  }
}

provider "aws" {
  region                      = "us-east-1"
  access_key                  = "test"
  secret_key                  = "test"
  skip_credentials_validation = true
  skip_metadata_api_check     = true
  skip_region_validation      = true
  skip_requesting_account_id  = true
  s3_use_path_style           = true
}

resource "aws_s3_bucket" "data_lake" {
  bucket = "acme-data-lakehouse-starter"
}

# TODO: Add aws_kms_key (with key rotation enabled),
#       aws_s3_bucket_versioning,
#       aws_s3_bucket_server_side_encryption_configuration,
#       aws_s3_bucket_public_access_block,
#       and aws_s3_bucket_lifecycle_configuration.

resource "aws_iam_role" "lake_ingestor" {
  name = "lake-ingestor-starter"
  assume_role_policy = jsonencode({
    Version = "2012-10-17"
    Statement = [{
      Effect    = "Allow"
      Action    = "sts:AssumeRole"
      Principal = { AWS = "arn:aws:iam::123456789012:root" }
    }]
  })
}

resource "aws_iam_policy" "lake_ingestor" {
  name = "lake-ingestor-overpermissive"
  # TODO: Replace s3:* on Resource * with least-privilege prefix and KMS permissions.
  policy = jsonencode({
    Version = "2012-10-17"
    Statement = [{
      Effect   = "Allow"
      Action   = "s3:*"
      Resource = "*"
    }]
  })
}

resource "aws_iam_role_policy_attachment" "lake_ingestor" {
  role       = aws_iam_role.lake_ingestor.name
  policy_arn = aws_iam_policy.lake_ingestor.arn
}
