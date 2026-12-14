"use client";

import { useEffect } from "react";
import { reportClientError } from "@/lib/error-reporter";

export default function DashboardError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    reportClientError({
      event: "dashboard_error_boundary",
      message: error.message,
      digest: error.digest ?? null,
      stack: error.stack,
    });
    console.error(
      JSON.stringify({
        timestamp: new Date().toISOString(),
        level: "error",
        event: "dashboard_error_boundary",
        digest: error.digest ?? null,
        message: error.message,
      })
    );
  }, [error]);

  const handleExportLocalAnswers = () => {
    const snapshot: Record<string, string> = {};
    for (let i = 0; i < window.localStorage.length; i++) {
      const k = window.localStorage.key(i);
      if (k && (k.includes("exam") || k.includes("cpns") || k.includes("answer"))) {
        snapshot[k] = window.localStorage.getItem(k) ?? "";
      }
    }
    const blob = new Blob(
      [JSON.stringify({ exportedAt: new Date().toISOString(), snapshot }, null, 2)],
      { type: "application/json" }
    );
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `simulasi-cpns-backup-${Date.now()}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="mx-auto my-12 max-w-lg rounded-2xl border border-red-200 bg-white p-6 shadow-sm dark:border-red-900/50 dark:bg-slate-900">
      <p className="font-mono text-xs uppercase tracking-wider text-red-600 dark:text-red-400">
        Transient Service Disruption
      </p>
      <h2 className="mt-1 text-xl font-bold text-slate-900 dark:text-slate-100">
        Terjadi Gangguan Koneksi Sementara
      </h2>
      <p className="mt-2 text-sm text-slate-600 dark:text-slate-400">
        Jawaban ujian Anda tetap tersimpan aman di penyimpanan lokal browser. Silakan coba muat ulang halaman atau unduh cadangan jawaban lokal Anda.
      </p>
      {error.digest && (
        <p className="mt-2 font-mono text-xs text-slate-500">
          Reference ID: {error.digest}
        </p>
      )}
      <div className="mt-5 flex flex-wrap gap-3">
        <button
          type="button"
          onClick={reset}
          className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold text-white transition hover:bg-blue-700"
        >
          Coba Muat Ulang
        </button>
        <button
          type="button"
          onClick={handleExportLocalAnswers}
          className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 transition hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
        >
          Unduh Backup Jawaban (JSON)
        </button>
      </div>
    </div>
  );
}
