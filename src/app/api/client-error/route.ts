import { NextRequest, NextResponse } from "next/server";
import { checkSlidingWindowLimit, logStructured } from "@/lib/observability";

export const dynamic = "force-dynamic";

interface IncomingClientError {
  event?: unknown;
  message?: unknown;
  digest?: unknown;
  route?: unknown;
  stack?: unknown;
}

function asTrimmedString(value: unknown, maxLen: number): string | null {
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  return trimmed ? trimmed.slice(0, maxLen) : null;
}

export async function POST(request: NextRequest) {
  const requestId = request.headers.get("x-request-id") || crypto.randomUUID();
  const clientIp =
    request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "unknown";

  const rate = checkSlidingWindowLimit(`client-error:${clientIp}`, 20, 60_000);
  if (!rate.allowed) {
    return NextResponse.json(
      { ok: false, error: "rate_limited", request_id: requestId },
      {
        status: 429,
        headers: { "Cache-Control": "no-store", "X-Request-ID": requestId },
      }
    );
  }

  let raw: IncomingClientError;
  try {
    raw = (await request.json()) as IncomingClientError;
  } catch {
    return NextResponse.json(
      { ok: false, error: "invalid_json", request_id: requestId },
      {
        status: 400,
        headers: { "Cache-Control": "no-store", "X-Request-ID": requestId },
      }
    );
  }

  const event = asTrimmedString(raw.event, 80) ?? "client_runtime_error";
  const message = asTrimmedString(raw.message, 500) ?? "Unknown client error";
  const digest = asTrimmedString(raw.digest, 120);
  const route = asTrimmedString(raw.route, 200) ?? "/";
  const stack = asTrimmedString(raw.stack, 1500);

  logStructured({
    level: "error",
    event,
    requestId,
    route,
    status: 500,
    meta: {
      message,
      digest,
      ...(stack ? { stack } : {}),
    },
  });

  return NextResponse.json(
    { ok: true, request_id: requestId },
    {
      status: 202,
      headers: { "Cache-Control": "no-store", "X-Request-ID": requestId },
    }
  );
}
