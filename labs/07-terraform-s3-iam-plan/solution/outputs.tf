output "bucket_name" {
  value       = aws_s3_bucket.data_lake.bucket
  description = "Provisioned data lake S3 bucket name."
}

output "kms_key_arn" {
  value       = aws_kms_key.lake_cmk.arn
  description = "Customer-managed KMS key ARN used for default bucket encryption."
}

output "ingestor_role_name" {
  value       = aws_iam_role.lake_ingestor.name
  description = "IAM role name assumed by ingestion jobs."
}
