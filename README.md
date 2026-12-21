# Simulasi CPNS — Cloud-Native CAT Tryout & Live Quiz Platform

[![DevSecOps CI & Container Build](https://github.com/helloaziz/Simulasi-CPNS/actions/workflows/ci.yml/badge.svg)](https://github.com/helloaziz/Simulasi-CPNS/actions/workflows/ci.yml)
[![Playwright E2E Smoke](https://github.com/helloaziz/Simulasi-CPNS/actions/workflows/e2e-smoke.yml/badge.svg)](https://github.com/helloaziz/Simulasi-CPNS/actions/workflows/e2e-smoke.yml)
[![DB Migration & RLS Audit](https://github.com/helloaziz/Simulasi-CPNS/actions/workflows/db-audit.yml/badge.svg)](https://github.com/helloaziz/Simulasi-CPNS/actions/workflows/db-audit.yml)
[![Better Stack Badge](https://incidents.betterstack.com/status-badges/v1/monitor/37vos.svg)](https://incidents.betterstack.com/?utm_source=status_badge)
[![Release](https://img.shields.io/badge/Release-v2.0.0-1D63EC?style=flat)](https://github.com/helloaziz/Simulasi-CPNS/releases/tag/v2.0.0)
[![Live Production](https://img.shields.io/badge/Live_App-cpns.hiaziz.com-1D63EC?style=flat)](https://cpns.hiaziz.com)
[![System Status](https://img.shields.io/badge/System_Status-%2Fstatus-10B981?style=flat)](https://cpns.hiaziz.com/status)
[![FinOps Cost](https://img.shields.io/badge/Monthly_Infra_Cost-%240%2Fmo-0F172A?style=flat)](#finops-devsecops--quality)

A production full-stack **Computer Assisted Test (CAT)** simulation and **real-time multiplayer quiz** platform built for Indonesian civil service exam candidates (**SKD CPNS 2026**), engineered with **Site Reliability Engineering (SRE)** principles, **SLI/SLO error-budget tracking**, **DevSecOps CI/CD**, and **$0/month FinOps architecture**.

- **Production App:** [https://cpns.hiaziz.com](https://cpns.hiaziz.com)
- **Live SRE Status & SLO Dashboard:** [https://cpns.hiaziz.com/status](https://cpns.hiaziz.com/status)
- **Synthetic Health Probe:** [https://cpns.hiaziz.com/api/health](https://cpns.hiaziz.com/api/health)

## Key Features

- **CAT Exam Experience:** Server-authoritative timer verification, keyboard shortcuts, question filters, per-question timing analytics, and shareable result cards.
- **Modern Design System (v2.0.0):** Frosted-glass navigation, unified pill-shaped (`rounded-full`) controls across landing, auth, and user/admin dashboards, ascending package catalog ordering, and high-contrast Light/Dark mode synchronization.
- **BKN-Aligned Scoring & Diagnostics:** TKP point distribution breakdown, BKN tie-breaker logic, SKD + SKB weighted score calculator, and sub-topic weakness breakdown backed by question topic classification (`004_question_topics.sql`).
- **Live Quiz & Admin Workflow:** Real-time multiplayer quiz rooms via Supabase Realtime and optional `topic` column support during admin question bank imports.
- **Question Bank Tooling:** Zero-dependency Python validator (`scripts/validate_question_bank.py`) integrated into CI alongside figural/package setup scripts.

## System Architecture

```mermaid
flowchart LR
    User["Candidate / Admin Browser"] -->|"HTTPS + HSTS"| Edge["Vercel Edge & Serverless (sin1)"]
    Probe["Synthetic Monitor\n(Better Stack Uptime)"] -->|"GET /api/health (3s timeout)"| Edge
    Edge -->|"RLS Auth + Pooled Queries"| DB[("Supabase PostgreSQL")]
    Edge -->|"Realtime WebSockets"| RT["Supabase Realtime (Live Quiz)"]
    Edge -->|"Figural Assets"| Storage["Supabase Object Storage"]
    User -.->|"POST /api/client-error"| Edge
    Edge -.->|"Sentry Envelope Relay"| Errors["Better Stack Error Tracking"]
    User <-->|"Immediate Backup"| Local[("Browser LocalStorage")]
    User -.->|"Debounced Upsert"| Edge
```

## Service Level Objectives (SLOs) & Observability

| ID | Objective | Service Level Indicator (SLI) | Target | 30-Day Budget |
| :--- | :--- | :--- | :---: | :---: |
| **SLO-01** | Core Platform & Exam Delivery | Synthetic uptime checks (Better Stack /api/health) | **99.9%** | `43.2 min` |
| **SLO-02** | Database & Health Probe Latency | `p95` round-trip query latency to Supabase | **99.5%** | `p95 < 400 ms` |
| **SLO-03** | Exam Answer State Durability | Dual-write persistence (`LocalStorage` + DB) | **99.95%** | Zero data loss |

- **Telemetry & Fail-Fast Probes:** Serverless functions are pinned to **`sin1` (Singapore)**. `GET /api/livez` provides a DB-free liveness probe (`p95 5.85ms` in cloud `k6`). `GET /api/health` and `/status` enforce a **`3.2s` hard deadline** (`AbortSignal.any` + `Promise.race`, `3.5s` on `/`) on Supabase probes, emit `X-Request-ID` headers, structured JSON logs, and live PostgreSQL RTT latency.
- **Status Dashboard & Error Budget:** `/status` integrates cached **Better Stack 30-day SLA** metrics and an error budget progress bar (when `BETTERSTACK_API_TOKEN` is configured).
- **Server-Side Error Relay:** `POST /api/client-error` keeps the DSN off the client bundle, applies sliding-window rate limiting (`20 req/60s` per IP), logs non-secret failure diagnostics, and forwards browser/runtime errors to Better Stack Error Tracking via the Sentry `/envelope/` format (when `BETTERSTACK_ERROR_DSN` is configured).
- **Engineering & Operations Docs:** [`ADR-001`](docs/adr/001-dual-layer-exam-persistence.md) · [`ADR-002`](docs/adr/002-zero-cost-observability-and-finops.md) · [`Runbook 01`](docs/runbooks/01-database-latency-and-quota.md) · [`Runbook 02`](docs/runbooks/02-high-concurrency-tryout-event.md) · [`Incident Runbook`](docs/RUNBOOK.md) · [`Load Test Report`](docs/LOAD_TEST.md) · [`Security Audit Notes`](docs/SECURITY_AUDIT_NOTES.md)

## FinOps, DevSecOps & Quality

- **Zero-Cost Stack:** Runs on Vercel Hobby (`$0/mo`), Supabase Free (`$0/mo`), and GitHub Actions Public (`$0/mo`) using debounced exam state mutations, `head: true` health queries, sliding-window rate limiting, and scheduled database keep-alive (`.github/workflows/keep-supabase-alive.yml`).
- **DevSecOps & Container Hardening:** Enforces PostgreSQL Row-Level Security (RLS), least-privilege function grants (`005`–`007`), HTTP security headers (`HSTS`, `X-Frame-Options`, `nosniff`), hardened non-root multi-stage `node:22-alpine` `Dockerfile` (`apk upgrade` + unused runtime CLI removal), weekly Dependabot updates, and automated **Gitleaks** secret scanning on every push/PR.
- **Automated Quality Gates:** CI (`.github/workflows/ci.yml` — typecheck, build, Gitleaks, Trivy image/config scans + CycloneDX SBOM, `kubeconform` + ephemeral `kind` smoke test, Terraform validation), **PostgreSQL Migration & RLS Audit** (`.github/workflows/db-audit.yml` on `postgres:16-alpine`), Playwright E2E smoke tests (`.github/workflows/e2e-smoke.yml`), and zero-dependency question bank validation (`scripts/validate_question_bank.py`).
- **Load Testing (`k6`):** Cloud runner benchmark (`.github/workflows/load-test-k6.yml`, `50 VUs` with `SIMULATE_DISTINCT_IPS=true`, hardened `1.0` CPU / `512Mi` container, placeholder DB) achieved **`1150/1150` checks (`100%`)**, **`10.32 req/s`**, **`p95 3.51s`** overall / **`5.85ms`** on `/api/livez`, `0.00%` unexpected errors, and a post-test container snapshot of **`83.81 MiB / 512 MiB` RAM** (`0.40%` CPU). Full progression and comparison tables are in [`docs/LOAD_TEST.md`](docs/LOAD_TEST.md).

## Quickstart

```bash
git clone https://github.com/helloaziz/Simulasi-CPNS.git && cd Simulasi-CPNS
cp .env.example .env.local
npm ci && npm run dev
# Or run via Docker Compose:
docker compose up --build -d
```

Optional server-side observability variables (`BETTERSTACK_API_TOKEN` for `/status` 30-day SLA widgets and `BETTERSTACK_ERROR_DSN` for `/api/client-error` forwarding) are documented as commented entries in `.env.example`.

## Useful Scripts

```bash
# Validate question bank integrity (no external Python packages required)
python3 scripts/validate_question_bank.py

# Run k6 load test against a local instance (see docs/LOAD_TEST.md for Docker usage)
k6 run scripts/load-test.js
```

## Author

**Muhammad Alwi Abdul Aziz** — Site Reliability Engineer | Cloud Engineer
GitHub: [@helloaziz](https://github.com/helloaziz) · LinkedIn: [in/helloaziz](https://www.linkedin.com/in/helloaziz/)
