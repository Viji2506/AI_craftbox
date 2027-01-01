"use client";

export interface ApiResult<T> {
  ok: boolean;
  status: number;
  data?: T;
  error?: string;
}

const TRANSIENT_WAKEUP_STATUSES = new Set([0, 502, 503, 504]);

function isWakeUpStatus(status: number): boolean {
  return TRANSIENT_WAKEUP_STATUSES.has(status);
}

/**
 * Typed fetch wrapper that safely handles network failures, non-JSON error responses,
 * and automatic one-time retry for idempotent GET requests during Render cold starts.
 */
export async function apiJson<T>(
  url: string,
  init?: RequestInit
): Promise<ApiResult<T>> {
  const method = (init?.method || "GET").toUpperCase();
  const maxAttempts = method === "GET" ? 2 : 1;

  for (let attempt = 0; attempt < maxAttempts; attempt++) {
    try {
      const hasBody = init?.body !== undefined;
      const headers = new Headers(init?.headers);
      if (hasBody && !headers.has("Content-Type")) {
        headers.set("Content-Type", "application/json");
      }

      const res = await fetch(url, {
        ...init,
        credentials: init?.credentials ?? "include",
        headers,
      });

      if (!res.ok && isWakeUpStatus(res.status) && attempt < maxAttempts - 1) {
        await new Promise((r) => setTimeout(r, 2500));
        continue;
      }

      const parsed = (await res.json().catch(() => null)) as
        | (T & { error?: string })
        | null;

      if (!res.ok) {
        const wakeMsg = isWakeUpStatus(res.status)
          ? "Backend server is waking up. Please wait a few seconds and try again."
          : undefined;
        return {
          ok: false,
          status: res.status,
          error: parsed?.error || wakeMsg || `Request failed (${res.status})`,
        };
      }

      return {
        ok: true,
        status: res.status,
        data: (parsed ?? {}) as T,
      };
    } catch (err) {
      if (attempt < maxAttempts - 1) {
        await new Promise((r) => setTimeout(r, 2500));
        continue;
      }
      return {
        ok: false,
        status: 0,
        error: err instanceof Error ? err.message : "Network request failed",
      };
    }
  }

  return {
    ok: false,
    status: 0,
    error: "Network request failed",
  };
}
