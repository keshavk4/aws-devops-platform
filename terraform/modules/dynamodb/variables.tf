variable "name" {
  description = "Table name prefix. The table is named <name>-links."
  type        = string
}

variable "kms_key_arn" {
  description = "CMK for encryption at rest."
  type        = string
}
