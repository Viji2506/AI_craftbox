export default function BackendIndexPage() {
  return (
    <main style={{ fontFamily: "system-ui, sans-serif", padding: "2rem" }}>
      <h1>CraftBox-AI Backend API</h1>
      <p>
        API endpoints are served under <code>/api/*</code>. Check{" "}
        <a href="/api/health">/api/health</a> for database connectivity.
      </p>
    </main>
  );
}
