# Security & Reliability Hardening Notes (`2026-12`)

Ringkasan perubahan hardening, temuan audit otomatis, dan bukti verifikasi untuk arsitektur `Simulasi-CPNS` (tanpa biaya infrastruktur tambahan / $0 tier).

## 1. Temuan & Perbaikan Kritis — Privilege Escalation `public.profiles.role`

- **Temuan (PR `#22`, commit `eadf60d`):** Pengujian otomatis di `postgres:16-alpine` (`.github/workflows/db-audit.yml` + `scripts/ci-verify-db.sql`) gagal merah pada check `5d/5` (`SECURITY FAIL: regular user escalated profiles.role to admin`).
- **Akar masalah (`001_initial_schema.sql`):**
  1. Trigger `public.prevent_role_escalation()` memakai `SECURITY DEFINER`, sehingga `current_user` berubah menjadi owner fungsi (`postgres`/`supabase_admin`) dan membuat pengecekan `current_user NOT IN ('postgres', 'supabase_admin')` selalu bernilai `false`.
  2. Policy RLS `UPDATE` pada `public.profiles` hanya memeriksa `id = auth.uid() OR public.is_admin()` tanpa mengunci kolom `role`.
- **Perbaikan (`supabase/migrations/006_fix_prevent_role_escalation.sql`, commit `69e0769`):**
  - Mengubah `prevent_role_escalation()` menjadi `SECURITY INVOKER` dengan pengecekan claim JWT dari `request.jwt.claim.role` maupun `auth.jwt()`.
  - Menambahkan penguncian kolom `role` di `WITH CHECK` policy `UPDATE` pada `public.profiles` sebagai *defense-in-depth*.
  - Menambah regression test `5e/5` untuk memastikan user biasa tetap dapat memperbarui `full_name` miliknya sendiri.
- **Verifikasi produksi (`2026-12-21`, Supabase `simulasi-cpns` / `main PRODUCTION`):**
  - `prevent_role_escalation`: `prosecdef = false`, `proconfig = ["search_path=public"]`, `anon_exec = false`, `auth_exec = false`.
  - Policy `UPDATE` pada `public.profiles` terkonfirmasi memuat pengecekan `role = (SELECT p.role FROM profiles p WHERE p.id = auth.uid())` pada kolom `with_check`.

## 2. Least-Privilege Function Grants (`supabase/migrations/005_harden_function_grants.sql`)

Setelah `002_grant_api_access.sql` membuka `EXECUTE` ke `anon`, `authenticated`, dan `service_role`, migrasi `005` memperketat hak eksekusi dan telah diverifikasi di produksi:

| Fungsi | `prosecdef` | `anon_exec` | `auth_exec` | Catatan |
| :--- | :---: | :---: | :---: | :--- |
| `set_updated_at` | `false` | `false` | `false` | Trigger internal |
| `handle_new_user` | `true` | `false` | `false` | Trigger signup (`search_path=public`) |
| `prevent_role_escalation` | `false` | `false` | `false` | Trigger anti-eskalasi (`SECURITY INVOKER`) |
| `sync_role_to_auth_metadata` | `true` | `false` | `false` | Trigger sync JWT (`search_path=public`) |
| `approve_payment_proof` | `true` | `false` | `true` | Body mewajibkan `public.is_admin()` |
| `reject_payment_proof` | `true` | `false` | `true` | Body mewajibkan `public.is_admin()` |
| `get_package_question_counts` | `true` | `true` | `true` | Diperlukan oleh landing page publik |

Default `EXECUTE` untuk role `anon` pada fungsi baru di schema `public` juga telah dicabut via `ALTER DEFAULT PRIVILEGES`.

## 3. Hardening Reliability, IaC & CI Pipeline

- **Fail-fast probe & SSR:** `AbortSignal.any` + `Promise.race` (`3.2s` di `/api/health` & `/status`, `3.5s` di `/`) memangkas `p95` benchmark cloud `k6` (`30 VUs`, placeholder DB) dari `7.11s` ke `3.52s` (`-50.5%`), sementara `/api/livez` (bebas DB) berada di `p95 8.33ms` (detail di [`docs/LOAD_TEST.md`](LOAD_TEST.md)).
- **Automation workflows:**
  - `.github/workflows/ci.yml` — typecheck, production build, Gitleaks secret scan, K8s/misconfig scan, container reproducibility, & Terraform validation (`infra/terraform/`).
  - `.github/workflows/db-audit.yml` — migrasi berurutan di `postgres:16-alpine` + audit RLS, `search_path`, grant, dan perilaku anti-eskalasi.
  - `.github/workflows/load-test-k6.yml` — benchmark `k6` manual (`workflow_dispatch`) terhadap container hardened `1.0` CPU / `512Mi` tanpa menyentuh kuota produksi.

## 4. Backlog Audit Lanjutan (Belum Dikerjakan)

- Meninjau policy `UPDATE` pada `public.exam_attempts` untuk memastikan tidak ada kolom sensitif/hasil skor yang dapat diubah klien saat `finished_at IS NULL`.
- Triase temuan CVE container image dari Trivy (mis. dependensi `xlsx@0.18.5`).
- Mengecek perilaku rate limiter `429` pada `/api/health` di container tanpa reverse proxy (Cloud `#1` mencatat `min=3.04ms`, Cloud `#2` mencatat `min=3.2s`).
- Mengaktifkan `PostgreSQL Migration, RLS & Grant Audit` sebagai *required status check* pada aturan proteksi branch `main` (jika belum diaktifkan).
- Menjalankan skenario `k6` lanjutan (`max_vus: 50`, `simulate_distinct_ips: true`).
