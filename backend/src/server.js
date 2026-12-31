import http from "node:http";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { createApp } from "./app.js";
import { loadConfig } from "./config.js";
import { createLogger } from "./logger.js";
import { createRateLimiter } from "./rateLimit.js";
import { createStoreFromConfig } from "./store.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const backendRoot = path.resolve(__dirname, "..");

const config = loadConfig({ backendRoot });
const logger = createLogger(config.logLevel);
const store = createStoreFromConfig(config);
const rateLimiter = createRateLimiter({
  max: config.rateLimitMax,
  windowMs: config.rateLimitWindowMs,
});

const server = http.createServer(
  createApp({
    store,
    corsOrigin: config.corsOrigin,
    maxBodyBytes: config.maxBodyBytes,
    rateLimiter,
    logger,
  }),
);

server.requestTimeout = config.requestTimeoutMs;
server.headersTimeout = Math.min(config.requestTimeoutMs, 10_000);

server.on("error", (err) => {
  logger.error("Server failed to start", { code: err.code, message: err.message });
  process.exit(1);
});

server.listen(config.port, config.host, () => {
  logger.info("Todo API listening", {
    url: `http://${config.host}:${config.port}`,
    storage: config.storage,
    corsOrigin: config.corsOrigin,
  });
});

let shuttingDown = false;
function shutdown(signal) {
  if (shuttingDown) return;
  shuttingDown = true;
  logger.info("Shutting down backend server", { signal });
  server.close(() => {
    process.exit(0);
  });
  setTimeout(() => process.exit(1), 5000).unref();
}

process.on("SIGINT", () => shutdown("SIGINT"));
process.on("SIGTERM", () => shutdown("SIGTERM"));
