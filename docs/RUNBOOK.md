# SRE Incident Runbook — Simulasi CPNS

- **Production App:** `https://cpns.hiaziz.com`
- **Status Dashboard:** `https://cpns.hiaziz.com/status`
- **Health Probe:** `GET https://cpns.hiaziz.com/api/health`
- **Synthetic Monitor:** Better Stack Uptime (interval 5 menit, region Asia, keyword `"healthy"`)
- **Monthly Budget:** `$0/month`

## 1. Alert Severity Matrix
- **SEV-1 (Critical):** `/api/health` non-200 atau tanpa `"healthy"` >10 menit.
- **SEV-2 (Degraded):** Lonjakan latensi probe (cold start) atau error parsial.
- **SEV-3 (Preventive):** Workflow `Keep Supabase Alive` atau CI gagal.

## 2. Triase Alert `/api/health`
1. Cek respons langsung & correlation ID: `curl -i https://cpns.hiaziz.com/api/health`
2. Cocokkan header `X-Request-ID` dengan **Vercel Logs**.
3. Jika HTTP 5xx dari edge, cek status deployment Vercel. Jika HTTP 200 tetapi status bukan `"healthy"`, cek database Supabase.

## 3. Mitigasi Cold Start & Auto-Pause Supabase Free Tier
- Workflow `.github/workflows/keep-supabase-alive.yml` melakukan ping otomatis tiap 4 hari via GitHub Secrets (`SUPABASE_URL`, `SUPABASE_ANON_KEY`).
- Jika proyek ter-pause karena inaktif >7 hari: buka dashboard Supabase → klik **Restore project** → jalankan ulang workflow **Keep Supabase Alive** di tab **Actions**.

## 4. Prosedur Rotasi Secrets
1. Regenerate kunci di **Supabase → Project Settings → API**.
2. Perbarui env vars di **Vercel** dan **GitHub → Settings → Secrets and variables → Actions**.
3. Redeploy Vercel dan pastikan **Secret Hygiene Scan (Gitleaks)** tetap hijau.

## 5. Client-Side Disaster Recovery & Rollback
- **Backup Lokal:** Jika database terganggu saat ujian, error boundary (`src/app/dashboard/error.tsx`) menyediakan tombol **Unduh Backup Jawaban (JSON)** dari `localStorage` beserta `Reference ID` (`digest`).
- **Rollback Cepat:** Gunakan **Promote to Production** pada deployment stabil sebelumnya di Vercel, atau `git revert <commit-sha>` di Git.
