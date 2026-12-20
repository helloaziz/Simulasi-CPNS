# Load Testing Guide (`k6`)

Jalankan pengujian beban **hanya ke lingkungan lokal** (`http://127.0.0.1:3000`) atau staging agar tidak menghabiskan kuota free-tier produksi.

## Prasyarat & Menjalankan

1. Jalankan aplikasi secara lokal (misalnya `docker compose up -d --build` atau build Next.js lokal).
2. Jalankan `k6` (langsung atau lewat Docker):

```bash
# Mode default (satu IP: HTTP 429 pada /api/health dianggap perilaku rate limiter normal)
k6 run scripts/load-test.js

# Simulasi banyak IP berbeda untuk mengukur throughput tanpa kena batas 60 req/60s per IP
k6 run -e BASE_URL=http://127.0.0.1:3000 -e MAX_VUS=50 -e SIMULATE_DISTINCT_IPS=true scripts/load-test.js

# Alternatif via Docker di WSL2 / Docker Desktop (masuk ke network Docker Compose)
docker run --rm -i \
  --network=kelasmateri-cpns_default \
  -e BASE_URL=http://simulasi-cpns-web:3000 \
  -e MAX_VUS=30 \
  grafana/k6 run - < scripts/load-test.js
```

## Catatan Desain

- Endpoint `GET /api/health` menerapkan sliding-window rate limiter `60` request per `60` detik per `X-Forwarded-For` (`src/app/api/health/route.ts`).
- Saat `SIMULATE_DISTINCT_IPS=false`, respons `429` dikategorikan sebagai status yang diharapkan sehingga metrik `http_req_failed` tetap fokus pada kegagalan tak terduga (mis. `5xx` atau timeout).
- Target threshold awal: `p(95) < 1500ms` dan `http_req_failed < 2%`.

## Hasil Pengujian

| Tanggal | Skenario | Max VUs | `p50` | `p95` | Throughput (req/s) | Error Rate | Bottleneck / Catatan |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 2026-12-14 | Single IP (`/` + `/status` + `/api/health`) — **baseline lokal `.env.example` (tanpa DB live)** | 30 | `12s` | `17.99s` | `1.32 req/s` (`141` req / `1m46.8s`) | `31.91%` (`45/141`) | Seluruh error berasal dari `/api/health` (`503`, `TypeError: fetch failed`); `/` & `/status` tetap `200` dengan `x-request-id` |
| - | Distinct IPs (`SIMULATE_DISTINCT_IPS=true`) | 50 | - | - | - | - | Belum dijalankan (ditunda hingga dijalankan terhadap DB staging/lokal live agar tidak sekadar mengantre timeout placeholder) |

### Detail Baseline Lokal (2026-12-14)

- **Lingkungan:** Container `simulasi-cpns-web` (`node:20-alpine` standalone, batas `1.0` CPU / `512M` RAM) dengan `.env.example` (placeholder Supabase, demi menjaga kuota free-tier produksi).
- **Baseline `curl` (sebelum beban):**
  - `/` → `HTTP 200` (`9.24s` awal, `8.41s` hit kedua)
  - `/status` → `HTTP 200` (`9.06s` awal, `8.13s` hit kedua)
  - `/api/health` → `HTTP 503` (`8.35s`, `TypeError: fetch failed`)
- **Metrik `k6`:**
  - Durasi total: `1m46.8s` (`45` iterasi selesai, `3` terinterupsi)
  - `http_req_duration`: avg `12.96s` · min `7.77s` · p50 `12s` · p90 `17.26s` · p95 `17.99s` · max `20.17s`
  - Checks lolos: `141 / 186` (`75.80%`) — `home status 200`, `status page 200`, dan `health has request id` lolos penuh; `health status expected` `0/45`
  - Trafik: `data_received` `7.4 MB` (`69 kB/s`), `data_sent` `12 kB` (`112 B/s`)
  - Resource pasca-tes (`docker stats`): `56.97MiB / 512MiB` (`11.13%`), CPU idle `0.19%`, `19` PIDS
- **Temuan SRE & Tindak Lanjut:**
  - **Bukan bottleneck CPU/RAM:** Memori container sangat rendah (`56.97MiB`), namun terjadi efek *fail-slow* saat Supabase tidak terjangkau karena tiap request menunggu ~`8–9s` hingga timeout/fallback sebelum mengembalikan respons.
  - **Degradasi terkendali:** `/` dan `/status` tidak crash (`200`), sedangkan `/api/health` tetap membalas `503` beserta `x-request-id`. Karena throughput tertahan di `1.32 req/s`, rate limiter `429` belum tersentuh.
  - **Status tindak lanjut:** `AbortSignal.timeout(3000)` sudah diterapkan di `src/app/api/health/route.ts`, endpoint ringan `/api/livez` (bebas DB) sudah ditambahkan untuk probe container/K8s/Cloud Run, dan benchmark cloud tersedia lewat `.github/workflows/load-test-k6.yml`.
  - **Langkah validasi berikutnya:** Jalankan ulang skenario `30` & `50 VUs` saat env staging/lokal terhubung ke instance Supabase uji (non-produksi) untuk mengukur latensi dan efektivitas rate limiter `429` yang sebenarnya.
