variable "project_id" {
  description = "GCP project ID for the Cloud Run deployment (placeholder during CI validation)"
  type        = string
  default     = "simulasi-cpns-placeholder"
}

variable "region" {
  description = "GCP region closest to Indonesia users (aligned with Vercel sin1)"
  type        = string
  default     = "asia-southeast1"
}

variable "service_name" {
  description = "Base name for Cloud Run service and Artifact Registry repository"
  type        = string
  default     = "simulasi-cpns-web"
}

variable "container_image" {
  description = "Immutable container image tag or SHA digest to deploy"
  type        = string
  default     = "ghcr.io/helloaziz/simulasi-cpns:v2.0.0"
}

variable "min_instances" {
  description = "Minimum Cloud Run instances (0 for scale-to-zero FinOps)"
  type        = number
  default     = 0
}

variable "max_instances" {
  description = "Maximum Cloud Run instances"
  type        = number
  default     = 5
}

variable "allow_unauthenticated" {
  description = "Expose Cloud Run service publicly for web candidates"
  type        = bool
  default     = true
}

variable "secret_env_map" {
  description = "Map of container environment variable names to Secret Manager secret IDs"
  type        = map(string)
  default = {
    NEXT_PUBLIC_SUPABASE_URL      = "supabase-url"
    NEXT_PUBLIC_SUPABASE_ANON_KEY = "supabase-anon-key"
  }
}
