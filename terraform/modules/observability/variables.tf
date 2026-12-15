variable "name" {
  description = "Name prefix for the log group, topic, and alarms."
  type        = string
}

variable "kms_key_arn" {
  description = "CMK for the log group and the alarm topic."
  type        = string
}

variable "log_retention_days" {
  description = "Application log retention."
  type        = number
  default     = 365
}

variable "alarm_email" {
  description = "Optional email subscription. Empty skips the subscription."
  type        = string
  default     = ""
}
