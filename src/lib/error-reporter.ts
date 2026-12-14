export interface ClientErrorPayload {
  event: string;
  message: string;
  digest?: string | null;
  route?: string;
  stack?: string;
}

export function reportClientError(payload: ClientErrorPayload): void {
  if (typeof window === "undefined") return;

  const body = JSON.stringify({
    event: payload.event.slice(0, 80),
    message: (payload.message || "Unknown client error").slice(0, 500),
    digest: payload.digest ? String(payload.digest).slice(0, 120) : null,
    route: (payload.route || window.location.pathname).slice(0, 200),
    stack: payload.stack ? payload.stack.slice(0, 1500) : null,
  });

  try {
    if (
      typeof navigator !== "undefined" &&
      typeof navigator.sendBeacon === "function"
    ) {
      const blob = new Blob([body], { type: "application/json" });
      if (navigator.sendBeacon("/api/client-error", blob)) return;
    }
    void fetch("/api/client-error", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body,
      keepalive: true,
    });
  } catch {
    // Jangan ganggu render error boundary jika pelaporan gagal
  }
}
