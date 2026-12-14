export type LogLevel = "info" | "warn" | "error";

export interface SloTarget {
  id: string;
  name: string;
  sliMetric: string;
  targetPercent: number;
  windowDays: number;
}

export const SLO_TARGETS: SloTarget[] = [
  { id: "SLO-01", name: "Core Platform & Exam Delivery Availability", sliMetric: "Synthetic uptime checks (Better Stack /api/health)", targetPercent: 99.9, windowDays: 30 },
  { id: "SLO-02", name: "Database & Health Probe Latency", sliMetric: "p95 round-trip query latency to Supabase PostgreSQL", targetPercent: 99.5, windowDays: 30 },
  { id: "SLO-03", name: "CAT Exam Answer State Durability", sliMetric: "Dual-write persistence (LocalStorage + Supabase upsert)", targetPercent: 99.95, windowDays: 30 },
];

export function calculateErrorBudgetMinutes(targetPercent: number, windowDays = 30): number {
  return Math.round(windowDays * 24 * 60 * ((100 - targetPercent) / 100) * 100) / 100;
}

export function logStructured(payload: {
  level: LogLevel;
  event: string;
  requestId?: string;
  route?: string;
  latencyMs?: number;
  status?: number;
  meta?: Record<string, unknown>;
}): void {
  const line = JSON.stringify({
    timestamp: new Date().toISOString(),
    service: "simulasi-cpns-web",
    environment: process.env.VERCEL_ENV || process.env.NODE_ENV || "development",
    ...payload,
  });
  if (payload.level === "error") console.error(line);
  else if (payload.level === "warn") console.warn(line);
  else console.log(line);
}

const buckets = new Map<string, { count: number; resetAt: number }>();

export function checkSlidingWindowLimit(key: string, maxRequests = 60, windowMs = 60_000) {
  const now = Date.now();
  const cur = buckets.get(key);
  if (!cur || now >= cur.resetAt) {
    const next = { count: 1, resetAt: now + windowMs };
    buckets.set(key, next);
    return { allowed: true, remaining: maxRequests - 1, resetAt: next.resetAt };
  }
  if (cur.count >= maxRequests) return { allowed: false, remaining: 0, resetAt: cur.resetAt };
  cur.count += 1;
  return { allowed: true, remaining: maxRequests - cur.count, resetAt: cur.resetAt };
}
