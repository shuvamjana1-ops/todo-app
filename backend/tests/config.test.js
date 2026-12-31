import assert from "node:assert/strict";
import http from "node:http";
import path from "node:path";
import { after, before, describe, it } from "node:test";
import { createApp } from "../src/app.js";
import { loadConfig } from "../src/config.js";
import { createRateLimiter } from "../src/rateLimit.js";
import { createMemoryTodoStore } from "../src/store.js";

const backendRoot = path.resolve(import.meta.dirname, "..");

describe("Backend Configuration", () => {
  it("loads sensible defaults and parses overrides", () => {
    const defaults = loadConfig({ backendRoot, env: {}, loadEnvFile: false });
    assert.equal(defaults.port, 4000);
    assert.equal(defaults.host, "127.0.0.1");
    assert.equal(defaults.corsOrigin, "*");
    assert.equal(defaults.storage, "json");
    assert.equal(defaults.logLevel, "info");

    const custom = loadConfig({
      backendRoot,
      loadEnvFile: false,
      env: {
        PORT: "5050",
        HOST: "0.0.0.0",
        CORS_ORIGIN: "http://127.0.0.1:4173, http://localhost:4173",
        STORAGE: "memory",
        LOG_LEVEL: "debug",
        RATE_LIMIT_MAX: "0",
      },
    });
    assert.equal(custom.port, 5050);
    assert.equal(custom.host, "0.0.0.0");
    assert.deepEqual(custom.corsOrigin, ["http://127.0.0.1:4173", "http://localhost:4173"]);
    assert.equal(custom.storage, "memory");
    assert.equal(custom.logLevel, "debug");
    assert.equal(custom.rateLimitMax, 0);
  });

  it("rejects invalid config values", () => {
    assert.throws(
      () => loadConfig({ backendRoot, loadEnvFile: false, env: { PORT: "not-a-port" } }),
      /Invalid PORT/,
    );
    assert.throws(
      () => loadConfig({ backendRoot, loadEnvFile: false, env: { HOST: "   " } }),
      /Invalid HOST/,
    );
    assert.throws(
      () => loadConfig({ backendRoot, loadEnvFile: false, env: { STORAGE: "postgres" } }),
      /Invalid STORAGE/,
    );
    assert.throws(
      () => loadConfig({ backendRoot, loadEnvFile: false, env: { LOG_LEVEL: "verbose" } }),
      /Invalid LOG_LEVEL/,
    );
  });
});

describe("Rate Limiter and HTTP Middleware", () => {
  let server;
  let baseUrl;

  before(async () => {
    const store = createMemoryTodoStore();
    const rateLimiter = createRateLimiter({ max: 5, windowMs: 60_000 });
    server = http.createServer(
      createApp({
        store,
        corsOrigin: ["http://127.0.0.1:4173", "http://localhost:4173"],
        rateLimiter,
      }),
    );
    await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
    baseUrl = `http://127.0.0.1:${server.address().port}`;
  });

  after(async () => {
    await new Promise((resolve) => server.close(resolve));
  });

  it("sets security headers, handles CORS allowlist, HEAD, 405, 415, and 429", async () => {
    const health = await fetch(`${baseUrl}/api/health`, {
      method: "HEAD",
      headers: { Origin: "http://localhost:4173" },
    });
    assert.equal(health.status, 200);
    assert.equal(health.headers.get("access-control-allow-origin"), "http://localhost:4173");
    assert.equal(health.headers.get("vary"), "Origin");
    assert.equal(health.headers.get("x-content-type-options"), "nosniff");
    assert.equal(health.headers.get("cache-control"), "no-store");

    const wrongMethod = await fetch(`${baseUrl}/api/health`, { method: "POST" });
    assert.equal(wrongMethod.status, 405);
    assert.match(wrongMethod.headers.get("allow"), /GET/);

    const wrongType = await fetch(`${baseUrl}/api/todos`, {
      method: "POST",
      headers: { "Content-Type": "text/plain" },
      body: "hello",
    });
    assert.equal(wrongType.status, 415);

    const okCreate = await fetch(`${baseUrl}/api/todos`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ text: "Memory store item" }),
    });
    assert.equal(okCreate.status, 201);

    const okList = await fetch(`${baseUrl}/api/todos`);
    assert.equal(okList.status, 200);

    // 6th request within window triggers 429
    const limited = await fetch(`${baseUrl}/api/todos`);
    assert.equal(limited.status, 429);
    assert.ok(Number(limited.headers.get("retry-after")) >= 1);
  });

  it("resets rate limit bucket after window expires", () => {
    const limiter = createRateLimiter({ max: 1, windowMs: 1000 });
    assert.equal(limiter.check("1.2.3.4", 1000).allowed, true);
    assert.equal(limiter.check("1.2.3.4", 1500).allowed, false);
    assert.equal(limiter.check("1.2.3.4", 2001).allowed, true);
  });
});
