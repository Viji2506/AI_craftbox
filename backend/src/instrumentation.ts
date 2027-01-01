export async function register() {
  if (process.env.NEXT_RUNTIME !== "nodejs") return;

  const { startKeepAliveScheduler } = await import("@/lib/keepalive");
  startKeepAliveScheduler();

  const { ensureSeeded } = await import("@/lib/mongodb");
  try {
    await ensureSeeded();
  } catch (err) {
    console.error(
      "[CraftBox-AI Backend] MongoDB startup connection failed:",
      err instanceof Error ? err.message : err
    );
  }
}
