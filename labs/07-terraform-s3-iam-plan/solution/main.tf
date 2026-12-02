resource "aws_kms_key" "lake_cmk" {
  description             = "Customer-managed KMS key for data lake S3 objects."
  deletion_window_in_days = 30
  enable_key_rotation     = true

  tags = {
    Environment = var.environment
    ManagedBy   = "terraform"
    Layer       = "lakehouse"
  }
}

resource "aws_s3_bucket" "data_lake" {
  bucket = var.bucket_name

  tags = {
    Environment = var.environment
    ManagedBy   = "terraform"
    CostCenter  = "data-platform"
  }
}

resource "aws_s3_bucket_versioning" "data_lake" {
  bucket = aws_s3_bucket.data_lake.id

  versioning_configuration {
    status = "Enabled"
  }
}

resource "aws_s3_bucket_server_side_encryption_configuration" "data_lake" {
  bucket = aws_s3_bucket.data_lake.id

  rule {
    apply_server_side_encryption_by_default {
      sse_algorithm     = "aws:kms"
      kms_master_key_id = aws_kms_key.lake_cmk.arn
    }
    bucket_key_enabled = true
  }
}

resource "aws_s3_bucket_public_access_block" "data_lake" {
  bucket = aws_s3_bucket.data_lake.id

  block_public_acls       = true
  block_public_policy     = true
  ignore_public_acls      = true
  restrict_public_buckets = true
}

resource "aws_s3_bucket_lifecycle_configuration" "data_lake" {
  bucket = aws_s3_bucket.data_lake.id

  rule {
    id     = "raw-tiering-and-multipart-cleanup"
    status = "Enabled"

    filter {
      prefix = "raw/"
    }

    transition {
      days          = 30
      storage_class = "STANDARD_IA"
    }

    transition {
      days          = 90
      storage_class = "GLACIER_IR"
    }

    noncurrent_version_expiration {
      noncurrent_days = 30
    }

    abort_incomplete_multipart_upload {
      days_after_initiation = 7
    }
  }
}

data "aws_iam_policy_document" "ingestor_assume_role" {
  statement {
    effect  = "Allow"
    actions = ["sts:AssumeRole"]

    principals {
      type        = "AWS"
      identifiers = [var.ingestor_principal_arn]
    }
  }
}

resource "aws_iam_role" "lake_ingestor" {
  name               = "lake-ingestor-${var.environment}"
  assume_role_policy = data.aws_iam_policy_document.ingestor_assume_role.json

  tags = {
    Environment = var.environment
    ManagedBy   = "terraform"
  }
}

data "aws_iam_policy_document" "lake_ingestor_permissions" {
  statement {
    sid    = "ListRawAndStagingPrefixes"
    effect = "Allow"
    actions = [
      "s3:ListBucket",
      "s3:GetBucketLocation",
    ]
    resources = [aws_s3_bucket.data_lake.arn]

    condition {
      test     = "StringLike"
      variable = "s3:prefix"
      values   = ["raw/*", "staging/*"]
    }
  }

  statement {
    sid    = "ReadWriteRawAndStagingObjects"
    effect = "Allow"
    actions = [
      "s3:GetObject",
      "s3:PutObject",
      "s3:AbortMultipartUpload",
    ]
    resources = [
      "${aws_s3_bucket.data_lake.arn}/raw/*",
      "${aws_s3_bucket.data_lake.arn}/staging/*",
    ]
  }

  statement {
    sid    = "UseLakeKmsKey"
    effect = "Allow"
    actions = [
      "kms:Decrypt",
      "kms:GenerateDataKey",
      "kms:DescribeKey",
    ]
    resources = [aws_kms_key.lake_cmk.arn]
  }
}

resource "aws_iam_policy" "lake_ingestor" {
  name        = "lake-ingestor-least-privilege-${var.environment}"
  description = "Least-privilege S3 and KMS policy scoped to raw/ and staging/ prefixes."
  policy      = data.aws_iam_policy_document.lake_ingestor_permissions.json
}

resource "aws_iam_role_policy_attachment" "lake_ingestor" {
  role       = aws_iam_role.lake_ingestor.name
  policy_arn = aws_iam_policy.lake_ingestor.arn
}
