# ADR-002: Zero-Cost SRE Observability & FinOps Guardrails
- **Status:** Accepted | **Author:** Muhammad Alwi Abdul Aziz

Operates at **$0/month** (Vercel Hobby + Supabase Free + GitHub Actions Public) with production observability, SLO tracking, and Cloud Run / Kubernetes container portability via `DOCKER_BUILD=1` standalone output, `GET /api/health` synthetic probes, `/status` error budgets, structured JSON logs (`X-Request-ID`), and sliding-window rate limiting.
