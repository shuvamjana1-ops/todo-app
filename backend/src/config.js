import { existsSync } from "node:fs";
import path from "node:path";

const VALID_STORAGE = new Set(["json", "memory"]);
const VALID_LOG_LEVELS = new Set(["silent", "error", "info", "debug"]);

function parsePositiveInt(rawValue, fallback, name, { min = 1, max = Number.MAX_SAFE_INTEGER } = {}) {
  if (rawValue === undefined || rawValue === "") {
    return fallback;
  }
  const parsed = Number(rawValue);
  if (!Number.isInteger(parsed) || parsed < min || parsed > max) {
    throw new Error(`Invalid ${name}: "${rawValue}". Expected an integer between ${min} and ${max}.`);
  }
  return parsed;
}

function parseCorsOrigin(rawValue) {
  const value = (rawValue ?? "*").trim();
  if (!value || value === "*") {
    return "*";
  }
  const origins = value
    .split(",")
    .map((item) => item.trim())
    .filter(Boolean);
  return origins.length <= 1 ? (origins[0] ?? "*") : origins;
}

/**
 * Load and validate backend configuration from environment variables and optional .env file.
 */
export function loadConfig({ backendRoot, env = process.env, loadEnvFile = true } = {}) {
  if (!backendRoot) {
    throw new Error("backendRoot is required to load backend configuration.");
  }

  if (loadEnvFile && env === process.env) {
    const envPath = path.join(backendRoot, ".env");
    if (existsSync(envPath) && typeof process.loadEnvFile === "function") {
      process.loadEnvFile(envPath);
    }
  }

  const host = (env.HOST ?? "127.0.0.1").trim();
  if (!host) {
    throw new Error('Invalid HOST: must not be empty.');
  }

  const storage = (env.STORAGE ?? "json").trim().toLowerCase();
  if (!VALID_STORAGE.has(storage)) {
    throw new Error(`Invalid STORAGE: "${env.STORAGE}". Expected "json" or "memory".`);
  }

  const logLevel = (env.LOG_LEVEL ?? "info").trim().toLowerCase();
  if (!VALID_LOG_LEVELS.has(logLevel)) {
    throw new Error(`Invalid LOG_LEVEL: "${env.LOG_LEVEL}". Expected silent, error, info, or debug.`);
  }

  const dataFile = path.resolve(backendRoot, (env.DATA_FILE ?? "data/todos.json").trim() || "data/todos.json");

  return {
    port: parsePositiveInt(env.PORT, 4000, "PORT", { min: 0, max: 65535 }),
    host,
    corsOrigin: parseCorsOrigin(env.CORS_ORIGIN),
    storage,
    dataFile,
    logLevel,
    maxBodyBytes: parsePositiveInt(env.MAX_BODY_BYTES, 64 * 1024, "MAX_BODY_BYTES", { min: 1024 }),
    rateLimitMax: parsePositiveInt(env.RATE_LIMIT_MAX, 120, "RATE_LIMIT_MAX", { min: 0 }),
    rateLimitWindowMs: parsePositiveInt(env.RATE_LIMIT_WINDOW_MS, 60_000, "RATE_LIMIT_WINDOW_MS", { min: 1000 }),
    requestTimeoutMs: parsePositiveInt(env.REQUEST_TIMEOUT_MS, 15_000, "REQUEST_TIMEOUT_MS", { min: 1000 }),
  };
}
