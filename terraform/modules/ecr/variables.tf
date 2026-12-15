variable "name" {
  description = "Repository name. Tags are immutable, so CI pushes a git SHA."
  type        = string
}

variable "kms_key_arn" {
  description = "CMK for image encryption."
  type        = string
}

variable "force_delete" {
  description = "Allow destroy to delete images. Leave false in prod."
  type        = bool
  default     = false
}
