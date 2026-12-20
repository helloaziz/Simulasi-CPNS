# Terraform Blueprint — GCP Cloud Run (`$0/mo` Validation Mode)

Production-style Infrastructure as Code (IaC) blueprint mirroring `deploy/cloudrun-service.yaml` for migrating **Simulasi CPNS** from Vercel Hobby to **Google Cloud Run** if traffic exceeds free-tier limits.

## Resources Defined
- **Artifact Registry (`DOCKER`)** in `asia-southeast1` (Singapore)
- **Dedicated Runtime Service Account** (`simulasi-cpns-sa`)
- **Secret Manager Secrets** (`supabase-url`, `supabase-anon-key`) with per-secret least-privilege `roles/secretmanager.secretAccessor` bindings (no project-wide secret IAM)
- **Cloud Run v2 Service** with scale-to-zero (`min_instances = 0`), DB-free `/api/livez` startup & liveness probes, `cpu_idle = true`, and conditional public invoker IAM

## CI Validation Only (Zero Cloud Cost)
Production remains hosted at `$0/month` on Vercel Hobby + Supabase Free. Do **not** run `terraform apply` unless intentionally provisioning GCP billing.

Every push and PR runs the following checks automatically in GitHub Actions (`IaC Validation (Terraform)`):
- `terraform fmt -check -diff -recursive`
- `terraform init -backend=false` & `terraform validate`
- `tflint --recursive`
- `trivy config` (`HIGH`/`CRITICAL` misconfiguration report in Job Summary)

## Usage (When Ready to Deploy)
1. Copy `terraform.tfvars.example` to `terraform.tfvars` and set `project_id` + an immutable image tag/digest.
2. Enable `run.googleapis.com`, `artifactregistry.googleapis.com`, `secretmanager.googleapis.com`, and `iam.googleapis.com`.
3. Populate secret versions in Secret Manager before routing production traffic.
4. Run `terraform init && terraform plan`.
