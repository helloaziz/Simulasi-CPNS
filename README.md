# Simulasi CPNS — Cloud-Native CAT Tryout & Live Quiz Platform

[![DevSecOps CI & Container Build](https://github.com/helloaziz/Simulasi-CPNS/actions/workflows/ci.yml/badge.svg)](https://github.com/helloaziz/Simulasi-CPNS/actions/workflows/ci.yml) [![Better Stack Badge](https://incidents.betterstack.com/status-badges/v1/monitor/37vos.svg)](https://incidents.betterstack.com/?utm_source=status_badge)
[![Live Production](https://img.shields.io/badge/Live_App-cpns.hiaziz.com-1D63EC?style=flat)](https://cpns.hiaziz.com)
[![System Status](https://img.shields.io/badge/System_Status-%2Fstatus-10B981?style=flat)](https://cpns.hiaziz.com/status)
[![FinOps Cost](https://img.shields.io/badge/Monthly_Infra_Cost-%240%2Fmo-0F172A?style=flat)](#finops--zero-cost-capacity-engineering)

A production full-stack **Computer Assisted Test (CAT)** simulation and **real-time multiplayer quiz** platform built for Indonesian civil service exam candidates (**SKD CPNS 2026**), engineered with **Site Reliability Engineering (SRE)** principles, **SLI/SLO error-budget tracking**, **DevSecOps CI/CD**, and **$0/month FinOps architecture**.

- **Production App:** [https://cpns.hiaziz.com](https://cpns.hiaziz.com)
- **Live SRE Status & SLO Dashboard:** [https://cpns.hiaziz.com/status](https://cpns.hiaziz.com/status)
- **Synthetic Health Probe:** [https://cpns.hiaziz.com/api/health](https://cpns.hiaziz.com/api/health)

## System Architecture

```mermaid
flowchart LR
    User["Candidate / Admin Browser"] -->|"HTTPS + HSTS"| Edge["Vercel Edge & Serverless Runtime"]
    Probe["Synthetic Monitor\n(Better Stack Uptime)"] -->|"GET /api/health"| Edge
    Edge -->|"RLS Auth + Pooled Queries"| DB[("Supabase PostgreSQL")]
    Edge -->|"Realtime WebSockets"| RT["Supabase Realtime (Live Quiz)"]
    Edge -->|"Figural Assets"| Storage["Supabase Object Storage"]
    User <-->|"Immediate Backup"| Local[("Browser LocalStorage")]
    User -.->|"Debounced Upsert"| Edge
```

## Service Level Objectives (SLOs) & Observability

| ID | Objective | Service Level Indicator (SLI) | Target | 30-Day Budget |
| :--- | :--- | :--- | :---: | :---: |
| **SLO-01** | Core Platform & Exam Delivery | Non-5xx HTTP responses / total requests | **99.9%** | `43.2 min` |
| **SLO-02** | Database & Health Probe Latency | `p95` round-trip query latency to Supabase | **99.5%** | `p95 < 400 ms` |
| **SLO-03** | Exam Answer State Durability | Dual-write persistence (`LocalStorage` + DB) | **99.95%** | Zero data loss |

- **Telemetry & Tracing:** `GET /api/health` emits `X-Request-ID` headers, structured JSON logs, and live PostgreSQL RTT latency.
- **Engineering Docs:** [`ADR-001`](docs/adr/001-dual-layer-exam-persistence.md) · [`ADR-002`](docs/adr/002-zero-cost-observability-and-finops.md) · [`Runbook 01`](docs/runbooks/01-database-latency-and-quota.md) · [`Runbook 02`](docs/runbooks/02-high-concurrency-tryout-event.md)

## FinOps & Zero-Cost Capacity Engineering

- **Zero-Cost Stack:** Runs on Vercel Hobby (`$0/mo`), Supabase Free (`$0/mo`), and GitHub Actions Public (`$0/mo`) using debounced exam state mutations, `head: true` health queries, and sliding-window rate limiting.
- **DevSecOps & Container Hardening:** Enforces PostgreSQL Row-Level Security (RLS), HTTP security headers (`HSTS`, `X-Frame-Options`, `nosniff`), non-root multi-stage Alpine `Dockerfile` (Cloud Run / Kubernetes ready), weekly Dependabot updates, and automated **Gitleaks** secret scanning on every push/PR.

## Quickstart

```bash
git clone [https://github.com/helloaziz/Simulasi-CPNS.git](https://github.com/helloaziz/Simulasi-CPNS.git) && cd Simulasi-CPNS
cp .env.example .env.local
npm ci && npm run dev
# Or run via Docker: docker compose up --build -d
```

## Author

**Muhammad Alwi Abdul Aziz** — Site Reliability Engineer | Cloud Engineer  
GitHub: [@helloaziz](https://github.com/helloaziz) · LinkedIn: [in/helloaziz](https://www.linkedin.com/in/helloaziz/)

## Operations & Incident Runbook

Prosedur triase insiden, mitigasi cold start Supabase, dan rotasi secret tersedia di [docs/RUNBOOK.md](docs/RUNBOOK.md).
