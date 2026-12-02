# Lab 07: Terraform S3 Data Lake Bucket and Least-Privilege IAM Role (Plan-Only)

Build plan-only Terraform Infrastructure-as-Code declaring an encrypted, versioned S3 data lake bucket, public-access blocks, lifecycle storage tiering, a dedicated KMS customer-managed key, and a least-privilege IAM role for ingestion workers without needing live AWS credentials.

## Prerequisites

- Docker and Docker Compose v2

## Project Layout

- `Dockerfile`: Python 3.11 + Terraform 1.9 binary with a pre-warmed offline AWS provider plugin cache
- `docker-compose.yml`: Isolated `tf` container mounting the lab workspace
- `starter/`: Incomplete Terraform configuration missing public access block, KMS encryption, lifecycle rules, and scoped IAM resource ARNs
- `solution/`: Complete plan-only Terraform module (`providers.tf`, `variables.tf`, `main.tf`, `outputs.tf`) passing security and formatting checks
- `tests/test_terraform_plan.py`: Runs `terraform fmt -check`, `terraform init`, `terraform validate`, and `terraform plan` + `terraform show -json` to inspect planned resources

## Run Locally

```bash
cd labs/07-terraform-s3-iam-plan
docker compose run --rm tf pytest -q tests/test_terraform_plan.py
docker compose down -v
```

No AWS keys or network calls are made during planning because `providers.tf` sets `skip_credentials_validation`, `skip_metadata_api_check`, `skip_region_validation`, and `skip_requesting_account_id` explicitly for local verification.
