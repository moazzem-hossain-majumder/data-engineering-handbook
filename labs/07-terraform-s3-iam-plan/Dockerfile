FROM hashicorp/terraform:1.9 AS tfbin
FROM python:3.11-slim

COPY --from=tfbin /bin/terraform /usr/local/bin/terraform
RUN pip install --no-cache-dir pytest==8.3.4

# Pre-warm the HashiCorp AWS provider plugin so local tests initialize offline in <1s.
RUN mkdir -p /opt/tf-cache/init && printf '%s\n' \
  'terraform {' \
  '  required_version = ">= 1.7.0"' \
  '  required_providers {' \
  '    aws = {' \
  '      source  = "hashicorp/aws"' \
  '      version = "~> 5.70"' \
  '    }' \
  '  }' \
  '}' > /opt/tf-cache/init/versions.tf && \
  TF_PLUGIN_CACHE_DIR=/opt/tf-cache terraform -chdir=/opt/tf-cache/init init -backend=false && \
  rm -rf /opt/tf-cache/init/.terraform.lock.hcl

ENV TF_PLUGIN_CACHE_DIR=/opt/tf-cache
WORKDIR /lab
