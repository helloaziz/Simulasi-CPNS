"use client";

import { useEffect } from "react";
import { reportClientError } from "@/lib/error-reporter";

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    reportClientError({
      event: "global_error_boundary",
      message: error.message,
      digest: error.digest ?? null,
      stack: error.stack,
    });
  }, [error]);

  return (
    <html lang="id">
      <body className="flex min-h-screen items-center justify-center bg-slate-950 p-4 text-slate-100">
        <div className="max-w-md rounded-2xl border border-slate-800 bg-slate-900 p-6">
          <h2 className="text-lg font-bold">Aplikasi Mengalami Gangguan Sementara</h2>
          <p className="mt-2 text-sm text-slate-400">
            Silakan muat ulang halaman untuk melanjutkan sesi Anda.
          </p>
          {error.digest && (
            <p className="mt-2 font-mono text-xs text-slate-500">ID: {error.digest}</p>
          )}
          <button
            type="button"
            onClick={reset}
            className="mt-4 rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-700"
          >
            Muat Ulang
          </button>
        </div>
      </body>
    </html>
  );
}
