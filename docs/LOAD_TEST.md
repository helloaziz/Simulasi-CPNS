# Load Testing Guide (`k6`)

Jalankan pengujian beban **hanya ke lingkungan lokal** (`http://127.0.0.1:3000`) atau staging agar tidak menghabiskan kuota free-tier produksi.

## Prasyarat & Menjalankan

1. Jalankan aplikasi secara lokal (misalnya `docker compose up -d` atau build Next.js lokal).
2. Jalankan `k6` (langsung atau lewat Docker):

```bash
# Mode default (satu IP: HTTP 429 pada /api/health dianggap perilaku rate limiter normal)
k6 run scripts/load-test.js

# Simulasi banyak IP berbeda untuk mengukur throughput tanpa kena batas 60 req/60s per IP
k6 run -e BASE_URL=http://127.0.0.1:3000 -e MAX_VUS=50 -e SIMULATE_DISTINCT_IPS=true scripts/load-test.js

# Alternatif via Docker (tanpa install k6 lokal)
docker run --rm -i --network=host grafana/k6 run - < scripts/load-test.js
```

## Catatan Desain

- Endpoint `GET /api/health` menerapkan sliding-window rate limiter `60` request per `60` detik per `X-Forwarded-For` (`src/app/api/health/route.ts`).
- Saat `SIMULATE_DISTINCT_IPS=false`, respons `429` dikategorikan sebagai status yang diharapkan sehingga metrik `http_req_failed` tetap fokus pada kegagalan tak terduga (mis. `5xx` atau timeout).
- Target threshold awal: `p(95) < 1500ms` dan `http_req_failed < 2%`.

## Hasil Pengujian

_(Belum dijalankan — isi setelah eksekusi `k6` lokal selesai.)_

| Tanggal | Skenario | Max VUs | `p50` | `p95` | Throughput (req/s) | Error Rate | Bottleneck / Catatan |
| --- | --- | --- | --- | --- | --- | --- | --- |
| - | Single IP (`/` + `/status` + `/api/health`) | 30 | - | - | - | - | - |
| - | Distinct IPs (`SIMULATE_DISTINCT_IPS=true`) | 50 | - | - | - | - | - |
