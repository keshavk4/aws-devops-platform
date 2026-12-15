variable "name" {
  description = "Name prefix for the task roles."
  type        = string
}

variable "region" {
  description = "Region used in the kms:ViaService condition."
  type        = string
}

variable "ecr_repository_arn" {
  description = "Repository the execution role may pull."
  type        = string
}

variable "log_group_arn" {
  description = "Application log group the execution role may write."
  type        = string
}

variable "dynamodb_table_arn" {
  description = "Links table the task role may read and write."
  type        = string
}

variable "kms_key_arn" {
  description = "CMK the task role may use, only via DynamoDB."
  type        = string
}
