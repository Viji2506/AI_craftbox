import { NextResponse } from "next/server";

export const dynamic = "force-dynamic";

function buildPingPayload() {
  return {
    ok: true,
    status: "awake",
    service: "craftbox-ai-backend",
    environment: process.env.NODE_ENV || "development",
    timestamp: new Date().toISOString(),
    uptimeSeconds: Math.round(process.uptime()),
  };
}

/**
 * Lightweight keep-alive & Render health check endpoint (zero DB latency).
 */
export async function GET() {
  return NextResponse.json(buildPingPayload(), {
    status: 200,
    headers: {
      "Cache-Control": "no-store, max-age=0",
    },
  });
}

export async function HEAD() {
  return new NextResponse(null, {
    status: 200,
    headers: {
      "Cache-Control": "no-store, max-age=0",
    },
  });
}
