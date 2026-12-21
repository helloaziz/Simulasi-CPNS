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
| 2026-12-20 | Single IP (`k6` Cloud Runner, `/api/livez` + `/` + `/status` + `/api/health`) — **placeholder DB** | 30 | `7.06s` (overall) / **`4.64ms`** (`/api/livez`) | `7.11s` (overall) / **`12.61ms`** (`/api/livez`) | `3.11 req/s` (`304` req / `1m37.7s`) | `0.00%` (`0/304` unexpected; exit `99` latency threshold) | Checks `380/380` (`100%`). `/`, `/status`, dan `/api/health` tertahan seragam di `7.05–7.15s` meskipun `/api/health` & `/status` sudah memakai `AbortSignal.timeout(3000)` — memicu patch `AbortSignal.any` + `Promise.race` (`3.2s`/`3.5s`) |
| 2026-12-21 | Single IP (`k6` Cloud Runner `#2`, post-`Promise.race`) — **placeholder DB** | 30 | **`3.2s`** (overall) / **`3.93ms`** (`/api/livez`) | **`3.52s`** (overall) / **`8.33ms`** (`/api/livez`) | **`6.20 req/s`** (`552` req / `1m29.0s`) | `0.00%` (`0/552` unexpected; **PASS**) | Checks `690/690` (`100%`). `p50` `-54.7%`, `p95` `-50.5%`, throughput `~2.0x` vs Cloud `#1`; `health` `3.2s`, `status` `3.22s`, `home` `3.52s` |
| 2026-12-21 | Distinct IPs (`k6` Cloud Runner `#3`, `SIMULATE_DISTINCT_IPS=true`) — **placeholder DB** | 50 | **`3.2s`** (overall) / **`2.91ms`** (`/api/livez`) | **`3.51s`** (overall) / **`5.85ms`** (`/api/livez`) | **`10.32 req/s`** (`920` req / `1m29.2s`) | `0.00%` (`0/920` unexpected; **PASS**) | Checks `1150/1150` (`100%`). Post-test snapshot: `83.81 MiB / 512 MiB` RAM (`16.37%`), `0.40%` CPU. Scaling `30→50 VUs`: throughput **`+66.3%`** linear, `p95` flat | 50 | - | - | - | - | Belum dijalankan (ditunda hingga dijalankan terhadap DB staging/lokal live agar tidak sekadar mengantre timeout placeholder) |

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

### Hasil Cloud Runner Baseline (2026-12-20 UTC / 2026-12-21 WIB)

- **Run:** GitHub Actions `Load Test (k6 Cloud)` (`30 VUs`, `1.0` CPU / `512Mi` RAM, container hardened `non-root` + `read-only` FS, DB placeholder).
- **Perbandingan terhadap baseline lokal `2026-12-14`:** `p50` overall turun `12s` -> `7.06s`, `p95` turun `17.99s` -> `7.11s`, `max` turun `20.17s` -> `7.34s`, throughput naik `1.32` -> `3.11 req/s` (`304` request, `76` iterasi selesai, `0` terinterupsi).
- **Breakdown per endpoint:**
  - `/api/livez` (DB-free): avg `6.62ms` · min `2.99ms` · `p50` **`4.64ms`** · `p90` `8.89ms` · `p95` **`12.61ms`** · max `73.12ms` (lolos `<300ms`)
  - `/api/health`: avg `6.78s` · min `3.04ms` (hit rate limiter `429`) · `p50` `7.05s` · `p95` `7.09s` · max `7.15s`
  - `/`: avg `7.09s` · min `7.04s` · `p50` `7.08s` · `p95` `7.15s` · max `7.34s`
  - `/status`: avg `7.07s` · min `7.03s` · `p50` `7.06s` · `p95` `7.12s` · max `7.17s`
- **Tindak lanjut (Tahap 5A):** Menambahkan `AbortSignal.any` + `Promise.race` (`3.2s` di `/api/health` & `/status`, `3.5s` di `/`) serta diagnostik `curl` tunggal di `.github/workflows/load-test-k6.yml` untuk memverifikasi apakah `7.05s` berasal dari DNS `getaddrinfo` di `musl`/Alpine atau `init.signal` pada `fetch`.

### Hasil Cloud Runner Post-Patch (`2026-12-21` WIB)

- **Run:** GitHub Actions `Load Test (k6 Cloud)` (`run 50700751519`, `30 VUs`, `1.0` CPU / `512Mi` RAM, hardened `non-root` + `read-only` FS, DB placeholder) — **PASS** dalam `2m 58s` (`running 1m29.0s`, `138` iterasi selesai, `0` terinterupsi).
- **Breakdown per endpoint:**
  - `/api/livez` (DB-free): avg `4.45ms` · min `2.58ms` · `p50` **`3.93ms`** · `p90` `6.35ms` · `p95` **`8.33ms`** · max `17.07ms` (threshold `<300ms` PASS)
  - `/api/health`: avg `3.2s` · min `3.2s` · `p50` `3.2s` · `p90` `3.2s` · `p95` **`3.2s`** · max `3.23s` (threshold `<4500ms` PASS)
  - `/status`: avg `3.21s` · min `3.2s` · `p50` `3.2s` · `p90` `3.21s` · `p95` **`3.22s`** · max `3.22s` (threshold `<4500ms` PASS)
  - `/`: avg `3.52s` · min `3.51s` · `p50` `3.51s` · `p90` `3.52s` · `p95` **`3.52s`** · max `3.56s` (threshold `<4500ms` PASS)
  - Overall `http_req_duration`: avg `2.48s` · min `2.58ms` · `p50` `3.2s` · `p90` `3.52s` · `p95` `3.52s` · max `3.56s`
  - **Checks & throughput:** `690/690` (`100.00%`, `7.75/s`), `552` HTTP req (`6.20 req/s`), `0.00%` `http_req_failed`, `iteration_duration` avg `10.94s` (`p95 10.96s`), data received `22 MB` (`249 kB/s`) / sent `62 kB` (`693 B/s`).
- **Perbandingan delta:**
  - vs Cloud `#1` (`2026-12-20`): `p50` `7.06s` -> `3.2s` (`-54.7%`), `p95` `7.11s` -> `3.52s` (`-50.5%`), `max` `7.34s` -> `3.56s` (`-51.5%`), `iteration_duration` avg `21.95s` -> `10.94s` (`-50.2%`), throughput `3.11` -> `6.20 req/s` (`~2.0x`), `/api/livez` `p95` `12.61ms` -> `8.33ms` (`-33.9%`).
  - vs baseline lokal (`2026-12-14`): `p50` `12s` -> `3.2s` (`-73.3%`), `p95` `17.99s` -> `3.52s` (`-80.4%`), `max` `20.17s` -> `3.56s` (`-82.4%`), throughput `1.32` -> `6.20 req/s` (`~4.7x`).
- **Catatan teknis:** Ketiga endpoint yang menyentuh DB berhenti rapat di `3.20–3.23s` dan `3.51–3.56s`, mengonfirmasi `Promise.race` benar-benar menjadi hard deadline yang mencegah hang ~`7.05s` ketika upstream DB/DNS bermasalah. Di Cloud `#2`, `/api/health` mencatat `min=3.2s` (tidak terlihat respons instan ~`3ms` seperti `min=3.04ms` di Cloud `#1`); perilaku rate limiter `429` pada mode container tanpa reverse proxy layak dicek pada iterasi berikutnya.

### Hasil Cloud Runner Distinct IPs — `50 VUs` (`2026-12-21` WIB)

- **Commit:** `427816c` (`max_vus: 50`, `simulate_distinct_ips: true`, `1.0` CPU / `512Mi` RAM, hardened `non-root` + `read-only` FS, placeholder DB) — **PASS** (`running 1m29.2s`, `230` iterasi selesai, `0` terinterupsi).
- **Single-request diagnostics (pre-ramp):**
  - `/api/livez`: HTTP `200`, `0.008446s` (`8.4ms`)
  - `/api/health`: HTTP `503`, `3.224817s` (`latency_ms: 3209`, `"error": "Database probe timeout (>3200ms)"`) — membuktikan hard deadline `Promise.race` aktif
  - `/status`: HTTP `200`, `3.218370s`
  - `/`: HTTP `200`, `3.626524s`
- **Breakdown per endpoint:**
  - `/api/livez` (DB-free): avg `3.59ms` · min `1.68ms` · `p50` **`2.91ms`** · `p90` `4.2ms` · `p95` **`5.85ms`** · max `39.3ms` (`<300ms` PASS)
  - `/api/health`: avg `3.2s` · min `3.2s` · `p50` `3.2s` · `p90` `3.2s` · `p95` **`3.2s`** · max `3.21s` (`<4500ms` PASS)
  - `/status`: avg `3.21s` · min `3.2s` · `p50` `3.2s` · `p90` `3.21s` · `p95` **`3.21s`** · max `3.34s` (`<4500ms` PASS)
  - `/`: avg `3.51s` · min `3.5s` · `p50` `3.51s` · `p90` `3.52s` · `p95` **`3.52s`** · max `3.65s` (`<4500ms` PASS)
  - Overall `http_req_duration`: avg `2.48s` · min `1.68ms` · `p50` `3.2s` · `p90` `3.51s` · `p95` `3.51s` · max `3.65s`
  - **Checks, throughput & resource:** `1150/1150` (`100.00%`, `12.89/s`), `920` HTTP req (`10.32 req/s`), `0.00%` `http_req_failed`, `iteration_duration` avg `10.93s` (`p95 10.96s`), data received `37 MB` (`414 kB/s`) / sent `103 kB` (`1.2 kB/s`), snapshot `docker stats` pasca-tes `83.81 MiB / 512 MiB` (`16.37%`), `0.40%` CPU, `11` PIDs.
- **Scaling vs Cloud `#2` (`30 VUs`):** throughput `6.20` -> `10.32 req/s` (`+66.3%`, hampir tepat proporsional `50/30`), overall `p95` flat (`3.52s` -> `3.51s`), `/api/livez` `p95` `8.33ms` -> `5.85ms`.
- **Perilaku rate limiter:** `/api/health` menerapkan `checkSlidingWindowLimit("health:" + clientIp, 60, 60_000)` berbasis header `x-forwarded-for` pertama (fallback `"unknown"`). Dengan `50` IP unik (~`4.6` req/IP selama `89s`), tidak ada request yang memicu `429`. Perbedaan `min=3.04ms` (Cloud `#1`) vs `min=3.2s` (Cloud `#2`) masih disimpan sebagai catatan verifikasi ringan `src/lib/rate-limit.ts`.
