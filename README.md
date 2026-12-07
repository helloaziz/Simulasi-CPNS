# Simulasi CPNS — Platform Latihan & Tryout CAT

Aplikasi web latihan soal dan simulasi Computer Assisted Test (CAT) untuk persiapan seleksi CPNS / ASN 2026. Dibangun untuk kebutuhan belajar mandiri dan tryout bersama secara gratis dengan sistem penilaian standar SKD CAT BKN.

- **Production URL:** [https://cpns.hiaziz.com](https://cpns.hiaziz.com)

## Fitur Utama

- **Penilaian Standar SKD CAT BKN:** Mendukung pemisahan subtes **TWK** (30 soal, +5/0, PG 65), **TIU** (35 soal, +5/0, PG 80), dan **TKP** (45 soal, bobot bertingkat 1–5 poin per opsi, PG 166) dengan total skor maksimal 550 dan durasi 100 menit.
- **Mode Simulasi & Latihan:** Mendukung mode *Simulasi* (timer hitung mundur, navigasi nomor, tanda ragu-ragu, pembahasan di akhir) serta mode *Latihan* (pembahasan dan rincian poin langsung per nomor soal).
- **Live Quiz (Real-Time):** Sesi kuis serentak menggunakan kode room dengan papan peringkat skor langsung.
- **Dashboard Admin & Manajemen Soal:** Kelola paket soal, tambah soal satuan (teks & gambar), atau import massal melalui template Excel (`.xlsx`) dan CSV (`.csv`) yang mendukung kolom `subtes` dan bobot `skor_a`–`skor_e`.
- **Riwayat & Evaluasi Nilai:** Pencatatan otomatis riwayat pengerjaan, rincian skor per subtes, dan status kelulusan ambang batas pada halaman profil.

## Tech Stack

- **Framework:** Next.js 16 (App Router, TypeScript, Tailwind CSS)
- **Backend & Database:** Supabase (PostgreSQL, Auth, Storage, Row Level Security)
- **Hosting & CI/CD:** Vercel + GitHub Actions (auto-deploy & database keep-alive)

## Setup & Deployment

1. Salin file environment dan isi kredensial Supabase Anda:
   ```bash
   cp .env.example .env.local
   ```
   Variabel yang dibutuhkan:
   - `NEXT_PUBLIC_SUPABASE_URL`
   - `NEXT_PUBLIC_SUPABASE_ANON_KEY`
   - `SUPABASE_SERVICE_ROLE_KEY`
   - `NEXT_PUBLIC_APP_URL`

2. Install dependensi dan jalankan server development:
   ```bash
   npm install
   npm run dev
   ```

3. Jalankan migrasi SQL di **Supabase SQL Editor** secara berurutan:
   - `supabase/migrations/001_initial_schema.sql`
   - `supabase/migrations/002_grant_api_access.sql`
   - `supabase/migrations/003_skd_bkn_scoring.sql`

4. Konfigurasi autentikasi & admin di Supabase:
   - Buka **Authentication → Sign In / Providers** lalu nonaktifkan **Confirm email** agar peserta baru dapat langsung masuk setelah registrasi.
   - Ubah akun pertama menjadi admin melalui **SQL Editor**:
     ```sql
     UPDATE public.profiles SET role = 'admin' WHERE email = 'emailanda@domain.com';
     ```
