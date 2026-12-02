variable "aws_region" {
  type        = string
  description = "AWS region hosting the data lake bucket."
  default     = "us-east-1"
}

variable "environment" {
  type        = string
  description = "Deployment environment label (dev, staging, prod)."
  default     = "prod"

  validation {
    condition     = contains(["dev", "staging", "prod"], var.environment)
    error_message = "environment must be one of dev, staging, or prod."
  }
}

variable "bucket_name" {
  type        = string
  description = "Globally unique S3 bucket name for curated and raw lakehouse layers."
  default     = "acme-data-lakehouse-prod-use1"
}

variable "ingestor_principal_arn" {
  type        = string
  description = "Workload account/role ARN permitted to assume the ingestion role."
  default     = "arn:aws:iam::123456789012:root"
}
