import { NextRequest, NextResponse } from "next/server";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  const requestId = request.headers.get("x-request-id") || crypto.randomUUID();

  return NextResponse.json(
    {
      status: "alive",
      service: "simulasi-cpns",
      timestamp: new Date().toISOString(),
      uptime_seconds: Math.round(process.uptime()),
      request_id: requestId,
    },
    {
      status: 200,
      headers: {
        "Cache-Control": "no-store, max-age=0",
        "X-Request-ID": requestId,
      },
    }
  );
}
