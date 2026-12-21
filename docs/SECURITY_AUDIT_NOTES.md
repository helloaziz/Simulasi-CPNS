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

## 4. Hardening `public.exam_attempts` (`supabase/migrations/007_harden_exam_attempts_rls.sql`)

- **Temuan:** Audit kode `src/` menunjukkan seluruh operasi `UPDATE` pada `exam_attempts` (`src/app/dashboard/exam/actions.ts` dan `src/app/dashboard/exam/[packageId]/page.tsx`) sudah memakai `createAdminClient()` (`service_role`), namun policy RLS lama masih mengizinkan user biasa melakukan `UPDATE` baris unfinished dan `INSERT` tanpa mengunci nilai awal skor/timer.
- **Perbaikan (`007` + regression test `5f`–`5h` di `scripts/ci-verify-db.sql`):**
  - Mengganti policy `UPDATE` menjadi admin-only (`public.is_admin()`).
  - Mengunci `INSERT` non-admin pada `score = 0`, `correct_count = 0`, `finished_at IS NULL`, `score_detail IS NULL`, dan `started_at` dalam toleransi `±2` menit dari `now()`.
  - **Status produksi:** Menunggu eksekusi manual `007_harden_exam_attempts_rls.sql` di Supabase SQL Editor setelah PR merge.

## 5. Triase Trivy Container Image (`2026-12-21`)

Hasil scan `simulasi-cpns:ci` (`node:20-alpine` / Alpine `3.23.4`) sebelum patch:
- **`app/package.json` & seluruh `app/node_modules/*`:** **`0` vulnerability**.
- **`usr/local/lib/node_modules/npm/` (`37` CVE: `35 HIGH`, `2 CRITICAL` — `tar@6.2.1`, `cross-spawn@7.0.3`, dll.):** Berasal dari CLI `npm` bawaan base image, tidak dipakai saat runtime Next.js standalone (`node server.js`).
- **Alpine `3.23.4` (`20 HIGH`, `0 CRITICAL`, semua berstatus `fixed`):** `busybox`/`ssl_client`, `libcrypto3`/`libssl3`, `musl`/`musl-utils`, `zlib`.
- **Mitigasi `Dockerfile`:** Upgrade ke `node:22-alpine` (sekaligus menghilangkan peringatan deprecation `@supabase/*@2.120.1`), tambah `apk upgrade --no-cache`, dan hapus `npm`/`npx`/`corepack`/`yarn` dari stage `runner`.
- **Risiko residu `xlsx@^0.18.5` (accepted risk sementara):** Hanya dipakai oleh komponen admin client-side `src/components/admin/QuestionImportManager.tsx` dan tidak terbundel ke `.next/standalone/node_modules` (tidak terekspos di runtime server). Di luar npm publik tidak ada versi perbaikan di registry npm standar; opsi jangka menengah adalah migrasi parser Excel admin ke library alternatif atau distribusi vendor resmi di PR terpisah.

## 6. Backlog Tersisa (Opsional)

- Terapkan `007_harden_exam_attempts_rls.sql` di Supabase produksi setelah PR merge dan verifikasi via `pg_policies`.
- Setelah Trivy image scan terkonfirmasi `0 HIGH/CRITICAL`, pertimbangkan mengubah `--exit-code 0` menjadi `--exit-code 1` pada langkah scan image di `.github/workflows/ci.yml`.
- Mengaktifkan `PostgreSQL Migration, RLS & Grant Audit` sebagai *required status check* pada branch protection `main`.
- Verifikasi ringan perilaku rate limiter `src/lib/rate-limit.ts` untuk menjelaskan `min=3.04ms` (Cloud `#1`) vs `min=3.2s` (Cloud `#2`).
