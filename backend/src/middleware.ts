import { NextRequest, NextResponse } from "next/server";

function getConfiguredOrigins(): string[] {
  const raw = [process.env.FRONTEND_URL, process.env.CORS_ORIGINS]
    .filter(Boolean)
    .join(",");

  return raw
    .split(",")
    .map((o) => o.trim().replace(/\/+$/, ""))
    .filter(Boolean);
}

function isOriginAllowed(origin: string | null): origin is string {
  if (!origin) return false;
  const clean = origin.trim().replace(/\/+$/, "");

  const configured = getConfiguredOrigins();
  if (configured.includes(clean) || configured.includes("*")) {
    return true;
  }

  // Allow local development origins
  if (/^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/i.test(clean)) {
    return true;
  }

  // Allow Vercel preview & production deployments unless explicitly disabled
  if (process.env.ALLOW_VERCEL_PREVIEWS !== "false" && /^https:\/\/[a-z0-9-]+\.vercel\.app$/i.test(clean)) {
    return true;
  }

  return false;
}

function applyCorsHeaders(headers: Headers, allowedOrigin: string | null): void {
  if (allowedOrigin) {
    headers.set("Access-Control-Allow-Origin", allowedOrigin);
    headers.set("Access-Control-Allow-Credentials", "true");
    headers.set("Vary", "Origin");
  }
  headers.set("Access-Control-Allow-Methods", "GET,POST,PUT,DELETE,OPTIONS,HEAD");
  headers.set("Access-Control-Allow-Headers", "Content-Type, Authorization, X-Requested-With");
}

export function middleware(req: NextRequest) {
  const origin = req.headers.get("origin");
  const allowedOrigin = isOriginAllowed(origin) ? origin : null;

  if (req.method === "OPTIONS") {
    const preflightHeaders = new Headers();
    applyCorsHeaders(preflightHeaders, allowedOrigin || getConfiguredOrigins()[0] || null);
    return new NextResponse(null, { status: 204, headers: preflightHeaders });
  }

  const res = NextResponse.next();
  applyCorsHeaders(res.headers, allowedOrigin);
  return res;
}

export const config = {
  matcher: "/api/:path*",
};
