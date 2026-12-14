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

async function forwardToBetterStack(payload: {
  requestId: string;
  event: string;
  message: string;
  digest: string | null;
  route: string;
  stack: string | null;
}): Promise<boolean> {
  const dsn = process.env.BETTERSTACK_ERROR_DSN?.trim();
  if (!dsn) return false;

  try {
    const parsed = new URL(dsn);
    const key = parsed.username;
    const projectId = parsed.pathname.replace(/^\/+/, "");
    if (!key || !projectId) return false;

    const envelopeUrl = `${parsed.protocol}//${parsed.host}/api/${projectId}/envelope/`;
    const nowTs = Math.floor(Date.now() / 1000);
    const nowIso = new Date(nowTs * 1000).toISOString();
    const hexId = payload.requestId.replace(/-/g, "").toLowerCase();
    const eventId = /^[0-9a-f]{32}$/.test(hexId)
      ? hexId
      : crypto.randomUUID().replace(/-/g, "");

    const sentryEvent = {
      event_id: eventId,
      timestamp: nowTs,
      level: "error",
      platform: "javascript",
      environment: process.env.VERCEL_ENV || process.env.NODE_ENV || "production",
      message: payload.message,
      logger: "simulasi-cpns",
      tags: {
        source: "client_error_relay",
        event: payload.event,
        route: payload.route,
        request_id: payload.requestId,
        ...(payload.digest ? { digest: payload.digest } : {}),
      },
      extra: {
        ...(payload.digest ? { digest: payload.digest } : {}),
        ...(payload.stack ? { stack: payload.stack } : {}),
      },
      exception: {
        values: [
          {
            type: payload.event,
            value: payload.message,
            stacktrace: {
              frames: [
                {
                  filename: payload.route,
                  function: payload.event,
                  lineno: 1,
                  colno: 1,
                  in_app: true,
                },
              ],
            },
          },
        ],
      },
    };

    const eventJson = JSON.stringify(sentryEvent);
    const eventByteLength = new TextEncoder().encode(eventJson).byteLength;
    const envelopeHeader = JSON.stringify({
      event_id: eventId,
      sent_at: nowIso,
      dsn,
    });
    const itemHeader = JSON.stringify({
      type: "event",
      content_type: "application/json",
      length: eventByteLength,
    });
    const envelopeBody = `${envelopeHeader}\n${itemHeader}\n${eventJson}\n`;

    const res = await fetch(envelopeUrl, {
      method: "POST",
      headers: {
        "Content-Type": "application/x-sentry-envelope",
        "X-Sentry-Auth": `Sentry sentry_version=7, sentry_key=${key}, sentry_client=simulasi-cpns/1.0`,
      },
      body: envelopeBody,
      signal: AbortSignal.timeout(3000),
    });
    return res.ok;
  } catch {
    return false;
  }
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

  const forwarded = await forwardToBetterStack({
    requestId,
    event,
    message,
    digest,
    route,
    stack,
  });

  return NextResponse.json(
    { ok: true, request_id: requestId, forwarded },
    {
      status: 202,
      headers: { "Cache-Control": "no-store", "X-Request-ID": requestId },
    }
  );
}
