import type { Metadata } from "next";
import Link from "next/link";
import { createClient } from "@supabase/supabase-js";
import { Activity, ArrowUpRight, Clock, Database, Server, ShieldCheck } from "lucide-react";
import { SLO_TARGETS, calculateErrorBudgetMinutes } from "@/lib/observability";
import { fetchBetterStackSla } from "@/lib/betterstack";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "System Status & SRE Telemetry — Simulasi CPNS",
  description: "Live service health, PostgreSQL latency probe, and SLO error budgets for Simulasi CPNS.",
};

async function runLiveProbe() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !anonKey) {
    return { dbStatus: "unconfigured" as const, dbLatencyMs: null, publishedPackages: 0, checkedAt: new Date().toISOString() };
  }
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
    const dbLatencyMs = Date.now() - t0;
    if (error) return { dbStatus: "down" as const, dbLatencyMs, publishedPackages: 0, checkedAt: new Date().toISOString() };
    return { dbStatus: dbLatencyMs >= 800 ? ("degraded" as const) : ("up" as const), dbLatencyMs, publishedPackages: count ?? 0, checkedAt: new Date().toISOString() };
  } catch {
    return { dbStatus: "down" as const, dbLatencyMs: Date.now() - t0, publishedPackages: 0, checkedAt: new Date().toISOString() };
  }
}

export default async function SystemStatusPage() {
  const availSlo = SLO_TARGETS.find((s) => s.id === "SLO-01");
  const [probe, sla] = await Promise.all([
    runLiveProbe(),
    fetchBetterStackSla(availSlo?.targetPercent ?? 99.9, availSlo?.windowDays ?? 30),
  ]);
  const isHealthy = probe.dbStatus === "up";
  const isDown = probe.dbStatus === "down";

  return (
    <main className="min-h-screen bg-[#0B1120] text-slate-200">
      <div className="mx-auto max-w-5xl px-4 py-10 sm:px-6 lg:px-8">
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#24324D] pb-6">
          <div>
            <p className="font-mono text-xs uppercase tracking-wider text-sky-400">SRE Observability &amp; Reliability Telemetry</p>
            <h1 className="mt-1 text-2xl font-bold text-slate-100 sm:text-3xl">Simulasi CPNS — System Status</h1>
          </div>
          <div className="flex items-center gap-3">
            <a href="/api/health" target="_blank" rel="noreferrer" className="inline-flex items-center gap-1.5 rounded-lg border border-[#24324D] bg-[#131C31] px-3.5 py-2 font-mono text-xs font-medium text-sky-300 transition hover:bg-[#19243B]">
              GET /api/health <ArrowUpRight className="h-3.5 w-3.5" />
            </a>
            <Link href="/" className="rounded-lg bg-blue-600 px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-blue-700">
              Ke Aplikasi Utama
            </Link>
          </div>
        </div>

        <div className={`mt-6 rounded-2xl border p-5 sm:p-6 ${isDown ? "border-red-500/40 bg-red-500/10" : isHealthy ? "border-emerald-500/40 bg-emerald-500/10" : "border-amber-500/40 bg-amber-500/10"}`}>
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <span className={`h-3.5 w-3.5 rounded-full ${isDown ? "bg-red-400" : isHealthy ? "bg-emerald-400" : "bg-amber-400"}`} />
              <div>
                <h2 className="text-lg font-bold text-slate-100">{isDown ? "Service Disruption Detected" : isHealthy ? "All Systems Operational" : "Degraded Performance"}</h2>
                <p className="text-xs text-slate-400">Live probe pada <span className="font-mono text-slate-300">{probe.checkedAt}</span></p>
              </div>
            </div>
            <span className="rounded-full border border-[#24324D] bg-[#131C31] px-3 py-1 font-mono text-xs text-slate-300">FinOps Tier: $0/mo Free Architecture</span>
          </div>
        </div>

        <section className="mt-6 grid gap-4 sm:grid-cols-2">
          <div className="rounded-2xl border border-[#24324D] bg-[#131C31] p-5">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2.5"><Server className="h-5 w-5 text-sky-400" /><h3 className="font-semibold text-slate-100">Next.js Edge &amp; Serverless Runtime</h3></div>
              <span className="rounded-full bg-emerald-500/15 px-2.5 py-0.5 font-mono text-xs font-medium text-emerald-300">OPERATIONAL</span>
            </div>
            <p className="mt-2 text-xs leading-relaxed text-slate-400">HTTP Security Headers (HSTS, X-Frame-Options, nosniff) dan sliding-window rate limiter.</p>
          </div>

          <div className="rounded-2xl border border-[#24324D] bg-[#131C31] p-5">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2.5"><Database className="h-5 w-5 text-sky-400" /><h3 className="font-semibold text-slate-100">Supabase PostgreSQL &amp; RLS</h3></div>
              <span className={`rounded-full px-2.5 py-0.5 font-mono text-xs font-medium ${isDown ? "bg-red-500/15 text-red-300" : isHealthy ? "bg-emerald-500/15 text-emerald-300" : "bg-amber-500/15 text-amber-300"}`}>{probe.dbStatus.toUpperCase()}</span>
            </div>
            <div className="mt-3 flex items-center gap-4 font-mono text-xs text-slate-300">
              <span>RTT Latency: <strong className="text-sky-300">{probe.dbLatencyMs !== null ? `${probe.dbLatencyMs} ms` : "N/A"}</strong></span>
              <span>Published Tryouts: <strong className="text-emerald-300">{probe.publishedPackages} paket</strong></span>
            </div>
          </div>

          <div className="rounded-2xl border border-[#24324D] bg-[#131C31] p-5">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2.5"><ShieldCheck className="h-5 w-5 text-sky-400" /><h3 className="font-semibold text-slate-100">CAT Exam Dual-Write Persistence</h3></div>
              <span className="rounded-full bg-emerald-500/15 px-2.5 py-0.5 font-mono text-xs font-medium text-emerald-300">OPERATIONAL</span>
            </div>
            <p className="mt-2 text-xs leading-relaxed text-slate-400">Backup instan di LocalStorage + sinkronisasi debounced ke PostgreSQL untuk mencegah kehilangan jawaban.</p>
          </div>

          <div className="rounded-2xl border border-[#24324D] bg-[#131C31] p-5">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2.5"><Activity className="h-5 w-5 text-sky-400" /><h3 className="font-semibold text-slate-100">Realtime Live Quiz Engine</h3></div>
              <span className="rounded-full bg-emerald-500/15 px-2.5 py-0.5 font-mono text-xs font-medium text-emerald-300">OPERATIONAL</span>
            </div>
            <p className="mt-2 text-xs leading-relaxed text-slate-400">Sinkronisasi kuis serentak berbasis Supabase Realtime dengan skor server-authoritative.</p>
          </div>
        </section>

        <section className="mt-8 rounded-2xl border border-[#24324D] bg-[#131C31] p-5 sm:p-6">
          <div className="flex items-center gap-2.5"><Clock className="h-5 w-5 text-sky-400" /><h2 className="text-lg font-bold text-slate-100">Service Level Objectives (SLO) &amp; Error Budgets</h2></div>
          <div className="mt-4 overflow-x-auto rounded-xl border border-[#24324D]">
            <table className="w-full border-collapse text-left text-xs sm:text-sm">
              <thead className="border-b border-[#24324D] bg-[#19243B] text-slate-200">
                <tr>
                  <th className="px-4 py-3 font-semibold">ID</th>
                  <th className="px-4 py-3 font-semibold">Objective</th>
                  <th className="px-4 py-3 font-semibold">SLI Definition</th>
                  <th className="whitespace-nowrap px-4 py-3 text-right font-semibold">Target</th>
                  <th className="whitespace-nowrap px-4 py-3 text-right font-semibold">Actual (30d)</th>
                  <th className="whitespace-nowrap px-4 py-3 text-right font-semibold">30d Budget</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#24324D] text-slate-300">
                {SLO_TARGETS.map((slo) => {
                  const budgetMin = calculateErrorBudgetMinutes(slo.targetPercent, slo.windowDays);
                  const isAvail = slo.id === "SLO-01";
                  const isLatency = slo.id === "SLO-02";
                  const meetsTarget = isAvail && sla ? sla.availabilityPercent >= slo.targetPercent : true;
                  return (
                    <tr key={slo.id} className="hover:bg-[#19243B]/60">
                      <td className="whitespace-nowrap px-4 py-3 font-mono text-xs text-sky-300">{slo.id}</td>
                      <td className="px-4 py-3 font-medium text-slate-100">{slo.name}</td>
                      <td className="px-4 py-3 text-slate-400">{slo.sliMetric}</td>
                      <td className="whitespace-nowrap px-4 py-3 text-right font-mono font-semibold text-emerald-300">{slo.targetPercent}%</td>
                      <td className="whitespace-nowrap px-4 py-3 text-right font-mono text-xs">
                        {isAvail && sla ? (
                          <span className={meetsTarget ? "text-emerald-300" : "text-red-300"}>
                            {sla.availabilityPercent.toFixed(3)}%
                          </span>
                        ) : isLatency && probe.dbLatencyMs !== null ? (
                          <span className="text-sky-300">{probe.dbLatencyMs} ms (probe)</span>
                        ) : (
                          <span className="text-slate-500">—</span>
                        )}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3 text-right font-mono text-xs text-slate-300">
                        {isAvail && sla ? (
                          <span>{(sla.totalDowntimeSeconds / 60).toFixed(1)} / {budgetMin} min</span>
                        ) : (
                          <span>{budgetMin} min</span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          {sla ? (
            <div className="mt-4">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-400">
                <span>
                  SLO-01 Error Budget terpakai:{" "}
                  <strong className={sla.errorBudgetUsedPercent >= 100 ? "text-red-300" : "text-slate-200"}>
                    {sla.errorBudgetUsedPercent}%
                  </strong>{" "}
                  ({sla.incidentCount} insiden dalam {sla.windowDays} hari terakhir via Better Stack)
                </span>
                <span className="font-mono text-[11px] text-slate-500">Cache ISR: 5m</span>
              </div>
              <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-[#19243B]">
                <div
                  className={`h-full rounded-full ${sla.errorBudgetUsedPercent >= 100 ? "bg-red-400" : sla.errorBudgetUsedPercent >= 70 ? "bg-amber-400" : "bg-emerald-400"}`}
                  style={{ width: `${Math.min(100, sla.errorBudgetUsedPercent)}%` }}
                />
              </div>
            </div>
          ) : (
            <p className="mt-3 text-xs text-slate-500">
              Data uptime historis 30 hari dari Better Stack belum aktif (menunggu env var API di Vercel).
            </p>
          )}
        </section>
      </div>
    </main>
  );
}
