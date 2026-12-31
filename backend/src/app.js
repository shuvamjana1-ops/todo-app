import { createLogger } from "./logger.js";
import { validateCreatePayload, validatePatchPayload } from "./validation.js";

const DEFAULT_MAX_BODY_BYTES = 64 * 1024;
const VALID_STATUSES = new Set(["all", "active", "completed"]);

class HttpError extends Error {
  constructor(status, code, message, headers = {}) {
    super(message);
    this.status = status;
    this.code = code;
    this.headers = headers;
  }
}

function resolveCorsHeader(requestOrigin, corsOrigin) {
  if (corsOrigin === "*") {
    return "*";
  }
  if (Array.isArray(corsOrigin)) {
    if (requestOrigin && corsOrigin.includes(requestOrigin)) {
      return requestOrigin;
    }
    return corsOrigin[0] ?? null;
  }
  return corsOrigin;
}

function setSecurityHeaders(res) {
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader("Cache-Control", "no-store");
  res.setHeader("Referrer-Policy", "no-referrer");
}

function sendJson(res, status, payload, extraHeaders = {}) {
  const body = JSON.stringify(payload);
  res.writeHead(status, {
    "Content-Type": "application/json; charset=utf-8",
    "Content-Length": Buffer.byteLength(body),
    ...extraHeaders,
  });
  res.end(body);
}

function assertJsonContentType(req) {
  const contentType = req.headers["content-type"];
  if (!contentType) return;
  const mediaType = contentType.split(";")[0].trim().toLowerCase();
  if (mediaType !== "application/json") {
    throw new HttpError(415, "UNSUPPORTED_MEDIA_TYPE", "Content-Type must be application/json.");
  }
}

async function readJsonBody(req, maxBodyBytes) {
  assertJsonContentType(req);

  const chunks = [];
  let totalBytes = 0;

  for await (const chunk of req) {
    totalBytes += chunk.length;
    if (totalBytes > maxBodyBytes) {
      throw new HttpError(413, "PAYLOAD_TOO_LARGE", `Request body exceeds ${maxBodyBytes} byte limit.`);
    }
    chunks.push(chunk);
  }

  const raw = Buffer.concat(chunks).toString("utf8").trim();
  if (!raw) {
    throw new HttpError(400, "INVALID_JSON", "Request body must not be empty.");
  }

  try {
    return JSON.parse(raw);
  } catch {
    throw new HttpError(400, "INVALID_JSON", "Request body contains invalid JSON.");
  }
}

function methodNotAllowed(allowedMethods) {
  return new HttpError(405, "METHOD_NOT_ALLOWED", `Method not allowed. Allowed: ${allowedMethods}.`, {
    Allow: allowedMethods,
  });
}

/**
 * Create the HTTP request handler for the Todo API.
 */
export function createApp({
  store,
  corsOrigin = "*",
  maxBodyBytes = DEFAULT_MAX_BODY_BYTES,
  rateLimiter = null,
  logger = createLogger("silent"),
}) {
  return async function handleRequest(req, res) {
    const startedAt = Date.now();
    const requestOrigin = req.headers.origin;
    const allowedOrigin = resolveCorsHeader(requestOrigin, corsOrigin);

    if (allowedOrigin) {
      res.setHeader("Access-Control-Allow-Origin", allowedOrigin);
      if (allowedOrigin !== "*") {
        res.setHeader("Vary", "Origin");
      }
    }
    res.setHeader("Access-Control-Allow-Methods", "GET, HEAD, POST, PATCH, DELETE, OPTIONS");
    res.setHeader("Access-Control-Allow-Headers", "Content-Type");
    setSecurityHeaders(res);

    if (req.method === "OPTIONS") {
      res.writeHead(204);
      res.end();
      return;
    }

    const url = new URL(req.url ?? "/", "http://localhost");
    const { pathname, searchParams } = url;

    res.once("finish", () => {
      logger.info("http_request", {
        method: req.method,
        path: pathname,
        status: res.statusCode,
        durationMs: Date.now() - startedAt,
      });
    });

    try {
      if (rateLimiter) {
        const clientIp = req.socket?.remoteAddress ?? "unknown";
        const verdict = rateLimiter.check(clientIp);
        if (!verdict.allowed) {
          throw new HttpError(429, "RATE_LIMITED", "Too many requests. Please slow down.", {
            "Retry-After": String(verdict.retryAfterSeconds),
          });
        }
      }

      if (pathname === "/api/health") {
        if (req.method === "GET") {
          sendJson(res, 200, { status: "ok" });
          return;
        }
        if (req.method === "HEAD") {
          const body = JSON.stringify({ status: "ok" });
          res.writeHead(200, {
            "Content-Type": "application/json; charset=utf-8",
            "Content-Length": Buffer.byteLength(body),
          });
          res.end();
          return;
        }
        throw methodNotAllowed("GET, HEAD, OPTIONS");
      }

      if (pathname === "/api/todos") {
        if (req.method === "GET") {
          const status = searchParams.get("status") ?? "all";
          if (!VALID_STATUSES.has(status)) {
            throw new HttpError(400, "VALIDATION_ERROR", "Status must be all, active, or completed.");
          }
          const q = searchParams.get("q") ?? "";
          const result = await store.list({ status, q });
          sendJson(res, 200, result);
          return;
        }

        if (req.method === "POST") {
          const body = await readJsonBody(req, maxBodyBytes);
          const validation = validateCreatePayload(body);
          if (!validation.ok) {
            throw new HttpError(400, "VALIDATION_ERROR", validation.error);
          }
          const todo = await store.create(validation.value);
          sendJson(res, 201, { todo });
          return;
        }

        throw methodNotAllowed("GET, POST, OPTIONS");
      }

      if (pathname === "/api/todos/completed") {
        if (req.method === "DELETE") {
          const deletedCount = await store.clearCompleted();
          sendJson(res, 200, { deletedCount });
          return;
        }
        throw methodNotAllowed("DELETE, OPTIONS");
      }

      const todoMatch = pathname.match(/^\/api\/todos\/([^/]+)$/);
      if (todoMatch) {
        let id;
        try {
          id = decodeURIComponent(todoMatch[1]);
        } catch {
          throw new HttpError(400, "VALIDATION_ERROR", "Task id is malformed.");
        }

        if (req.method === "PATCH") {
          const body = await readJsonBody(req, maxBodyBytes);
          const validation = validatePatchPayload(body);
          if (!validation.ok) {
            throw new HttpError(400, "VALIDATION_ERROR", validation.error);
          }
          const todo = await store.update(id, validation.value);
          if (!todo) {
            throw new HttpError(404, "NOT_FOUND", "Task not found.");
          }
          sendJson(res, 200, { todo });
          return;
        }

        if (req.method === "DELETE") {
          const deleted = await store.remove(id);
          if (!deleted) {
            throw new HttpError(404, "NOT_FOUND", "Task not found.");
          }
          sendJson(res, 200, { deleted: true, id });
          return;
        }

        throw methodNotAllowed("PATCH, DELETE, OPTIONS");
      }

      throw new HttpError(404, "NOT_FOUND", `Route ${req.method} ${pathname} not found.`);
    } catch (err) {
      if (err instanceof HttpError) {
        sendJson(
          res,
          err.status,
          { error: { code: err.code, message: err.message } },
          err.headers,
        );
        return;
      }
      logger.error("Unhandled backend error", { error: err?.message ?? String(err) });
      sendJson(res, 500, {
        error: { code: "INTERNAL_ERROR", message: "An unexpected server error occurred." },
      });
    }
  };
}
