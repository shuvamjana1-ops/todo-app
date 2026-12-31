const port = process.env.PORT ?? "4000";
const host = process.env.HEALTHCHECK_HOST ?? "127.0.0.1";
const url = `http://${host}:${port}/api/health`;

try {
  const response = await fetch(url, { signal: AbortSignal.timeout(3000) });
  if (!response.ok) {
    console.error(`Healthcheck failed with status ${response.status}`);
    process.exit(1);
  }
  const data = await response.json();
  if (data?.status !== "ok") {
    console.error("Healthcheck returned unexpected payload", data);
    process.exit(1);
  }
  console.log(`Healthy: ${url}`);
} catch (err) {
  console.error(`Healthcheck failed for ${url}:`, err?.message ?? err);
  process.exit(1);
}
