# Runbook 01: Supabase Database Latency Spike or Quota Saturation
1. **Triage:** Run `curl -i https://cpns.hiaziz.com/api/health` and inspect `checks.database.latency_ms` and `X-Request-ID`.
2. **Mitigation:** Ensure no bulk Excel import overlaps peak traffic, confirm `head: true` probes, and prune unsubmitted `exam_sessions` older than 30 days.
3. **Recovery:** Confirm `GET /api/health` returns HTTP `200` (`"status": "healthy"`) with `latency_ms < 400` for 3 consecutive checks.
