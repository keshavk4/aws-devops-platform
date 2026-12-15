terraform {
  backend "s3" {
    # Partial configuration. Do not put the bucket name in this file.
    # terraform init -backend-config=../../backend.hcl
    # See terraform/backend.hcl.example and the README.
  }
}
