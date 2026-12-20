import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import { SLO_TARGETS, checkSlidingWindowLimit, logStructured } from "@/lib/observability";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  const startedAt = Date.now();
  const requestId = request.headers.get("x-request-id") || crypto.randomUUID();
  const clientIp = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "unknown";

  const rate = checkSlidingWindowLimit(`health:${clientIp}`, 60, 60_000);
  if (!rate.allowed) {
    logStructured({ level: "warn", event: "health_probe_rate_limited", requestId, route: "/api/health", status: 429 });
    return NextResponse.json(
      { status: "rate_limited", request_id: requestId, retry_after_ms: Math.max(0, rate.resetAt - Date.now()) },
      { status: 429, headers: { "Cache-Control": "no-store", "X-Request-ID": requestId } }
    );
  }

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  let dbStatus: "up" | "degraded" | "down" | "unconfigured" = "unconfigured";
  let dbLatencyMs: number | null = null;
  let publishedPackages: number | null = null;
  let dbError: string | null = null;

  if (url && anonKey) {
    const t0 = Date.now();
    try {
      const supabase = createClient(url, anonKey, {
        auth: { persistSession: false },
        global: {
          fetch: (input, init) => {
            const timeoutSignal = AbortSignal.timeout(3000);
            const signal = init?.signal ? AbortSignal.any([init.signal, timeoutSignal]) : timeoutSignal;
            return fetch(input, { ...init, signal });
          },
        },
      });
      const queryPromise = Promise.resolve(
        supabase.from("packages").select("id", { count: "exact", head: true }).eq("is_published", true)
      );
      queryPromise.catch(() => {});
      let timer: ReturnType<typeof setTimeout> | undefined;
      const timeoutPromise = new Promise<never>((_, reject) => {
        timer = setTimeout(() => reject(new Error("Database probe timeout (>3200ms)")), 3200);
      });
      const { count, error } = await Promise.race([queryPromise, timeoutPromise]).finally(() => {
        if (timer) clearTimeout(timer);
      });
      dbLatencyMs = Date.now() - t0;
      if (error) {
        dbStatus = "down";
        dbError = error.message;
      } else {
        publishedPackages = count ?? 0;
        dbStatus = dbLatencyMs >= 800 ? "degraded" : "up";
      }
    } catch (err) {
      dbLatencyMs = Date.now() - t0;
      dbStatus = "down";
      dbError = err instanceof Error ? err.message : "Unknown database error";
    }
  }

  const latencyMs = Date.now() - startedAt;
  const status = dbStatus === "down" ? "unhealthy" : dbStatus === "up" ? "healthy" : "degraded";
  const httpStatus = status === "unhealthy" ? 503 : 200;

  logStructured({ level: httpStatus === 503 ? "error" : "info", event: "health_probe_completed", requestId, route: "/api/health", latencyMs, status: httpStatus, meta: { dbStatus, dbLatencyMs, publishedPackages } });

  return NextResponse.json(
    {
      status,
      service: "simulasi-cpns",
      version: process.env.VERCEL_GIT_COMMIT_SHA?.slice(0, 7) || "local",
      environment: process.env.VERCEL_ENV || process.env.NODE_ENV || "development",
      timestamp: new Date().toISOString(),
      uptime_seconds: Math.round(process.uptime()),
      request_id: requestId,
      latency_ms: latencyMs,
      checks: {
        database: { status: dbStatus, latency_ms: dbLatencyMs, published_packages: publishedPackages, ...(dbError ? { error: dbError } : {}) },
        exam_persistence: { status: "up", strategy: "dual-write-localstorage-supabase" },
      },
      slo_summary: SLO_TARGETS.map((s) => ({ id: s.id, name: s.name, target: `${s.targetPercent}%`, window: `${s.windowDays}d` })),
    },
    { status: httpStatus, headers: { "Cache-Control": "no-store, max-age=0", "X-Request-ID": requestId } }
  );
}
