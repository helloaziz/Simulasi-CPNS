# Simulasi CPNS — Platform Latihan & Tryout CAT

Aplikasi web latihan soal dan simulasi Computer Assisted Test (CAT) untuk persiapan seleksi CPNS / ASN 2026. Dibangun untuk kebutuhan belajar mandiri dan tryout bersama secara gratis.

- **Production URL:** [https://cpns.hiaziz.com](https://cpns.hiaziz.com)

## Fitur Utama

- **Mode Simulasi & Latihan:** Mendukung mode *Simulasi* (timer hitung mundur, navigasi nomor, tanda ragu-ragu, pembahasan di akhir) serta mode *Latihan* (pembahasan langsung per nomor soal).
- **Live Quiz (Real-Time):** Sesi kuis serentak menggunakan kode room dengan papan peringkat skor langsung.
- **Dashboard Admin & Manajemen Soal:** Kelola paket soal, tambah soal satuan (teks & gambar), atau import massal melalui template Excel (`.xlsx`) dan CSV (`.csv`).
- **Riwayat & Evaluasi Nilai:** Pencatatan otomatis riwayat pengerjaan dan skor peserta pada halaman profil.

## Tech Stack

- **Framework:** Next.js 16 (App Router, TypeScript, Tailwind CSS)
- **Backend & Database:** Supabase (PostgreSQL, Auth, Storage, Row Level Security)
- **Hosting & CI/CD:** Vercel + GitHub Actions (auto-deploy & database keep-alive)

## Menjalankan Secara Lokal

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

4. Ubah akun pertama menjadi admin melalui SQL Editor:
   ```sql
   UPDATE public.profiles SET role = 'admin' WHERE email = 'emailanda@domain.com';
   ```
