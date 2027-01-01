const DEFAULT_KEEPALIVE_INTERVAL_MS = 14 * 60 * 1000; // 14 minutes (before Render's 15m idle sleep)

const globalForKeepAlive = globalThis as unknown as {
  craftboxKeepAliveTimer?: ReturnType<typeof setInterval>;
};

function resolveKeepAliveTarget(): string | null {
  const raw =
    process.env.KEEPALIVE_URL?.trim() ||
    process.env.RENDER_EXTERNAL_URL?.trim() ||
    process.env.BACKEND_PUBLIC_URL?.trim();

  if (!raw) return null;
  const withProto = /^https?:\/\//i.test(raw) ? raw : `https://${raw}`;
  return `${withProto.replace(/\/+$/, "")}/api/ping`;
}

/**
 * Starts a background keep-alive ping every 14 minutes when deployed on Render
 * (or whenever KEEPALIVE_URL / RENDER_EXTERNAL_URL is set).
 */
export function startKeepAliveScheduler(): void {
  if (process.env.DISABLE_KEEPALIVE === "true") return;
  if (globalForKeepAlive.craftboxKeepAliveTimer) return;

  const targetUrl = resolveKeepAliveTarget();
  if (!targetUrl) return;

  const parsedInterval = Number(process.env.KEEPALIVE_INTERVAL_MS);
  const intervalMs =
    Number.isFinite(parsedInterval) && parsedInterval >= 60_000
      ? parsedInterval
      : DEFAULT_KEEPALIVE_INTERVAL_MS;

  const sendPing = async () => {
    try {
      const res = await fetch(targetUrl, {
        method: "GET",
        headers: { "User-Agent": "CraftBox-KeepAlive/1.0" },
        signal: AbortSignal.timeout(10_000),
      });
      console.log(
        `[CraftBox-AI KeepAlive] Ping ${targetUrl} -> HTTP ${res.status} at ${new Date().toISOString()}`
      );
    } catch (err) {
      console.warn(
        `[CraftBox-AI KeepAlive] Ping failed for ${targetUrl}:`,
        err instanceof Error ? err.message : err
      );
    }
  };

  console.log(
    `[CraftBox-AI KeepAlive] Active every ${Math.round(intervalMs / 60_000)}m -> ${targetUrl}`
  );

  const timer = setInterval(() => {
    void sendPing();
  }, intervalMs);

  // Do not block graceful process shutdown
  if (typeof timer.unref === "function") {
    timer.unref();
  }
  globalForKeepAlive.craftboxKeepAliveTimer = timer;
}
