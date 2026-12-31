import { validateCreatePayload, validatePatchPayload } from "./validation.js";

const MAX_BODY_BYTES = 64 * 1024;
const VALID_STATUSES = new Set(["all", "active", "completed"]);

class HttpError extends Error {
  constructor(status, code, message) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

function sendJson(res, status, payload) {
  const body = JSON.stringify(payload);
  res.writeHead(status, {
    "Content-Type": "application/json; charset=utf-8",
    "Content-Length": Buffer.byteLength(body),
  });
  res.end(body);
}

async function readJsonBody(req) {
  const chunks = [];
  let totalBytes = 0;

  for await (const chunk of req) {
    totalBytes += chunk.length;
    if (totalBytes > MAX_BODY_BYTES) {
      throw new HttpError(413, "PAYLOAD_TOO_LARGE", "Request body exceeds 64KB limit.");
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

/**
 * Create the HTTP request handler for the Todo API.
 */
export function createApp({ store, corsOrigin = "*" }) {
  return async function handleRequest(req, res) {
    res.setHeader("Access-Control-Allow-Origin", corsOrigin);
    res.setHeader("Access-Control-Allow-Methods", "GET, POST, PATCH, DELETE, OPTIONS");
    res.setHeader("Access-Control-Allow-Headers", "Content-Type");

    if (req.method === "OPTIONS") {
      res.writeHead(204);
      res.end();
      return;
    }

    try {
      const url = new URL(req.url ?? "/", "http://localhost");
      const { pathname, searchParams } = url;

      if (req.method === "GET" && pathname === "/api/health") {
        sendJson(res, 200, { status: "ok" });
        return;
      }

      if (req.method === "GET" && pathname === "/api/todos") {
        const status = searchParams.get("status") ?? "all";
        if (!VALID_STATUSES.has(status)) {
          throw new HttpError(400, "VALIDATION_ERROR", "Status must be all, active, or completed.");
        }
        const q = searchParams.get("q") ?? "";
        const result = await store.list({ status, q });
        sendJson(res, 200, result);
        return;
      }

      if (req.method === "POST" && pathname === "/api/todos") {
        const body = await readJsonBody(req);
        const validation = validateCreatePayload(body);
        if (!validation.ok) {
          throw new HttpError(400, "VALIDATION_ERROR", validation.error);
        }
        const todo = await store.create(validation.value);
        sendJson(res, 201, { todo });
        return;
      }

      if (req.method === "DELETE" && pathname === "/api/todos/completed") {
        const deletedCount = await store.clearCompleted();
        sendJson(res, 200, { deletedCount });
        return;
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
          const body = await readJsonBody(req);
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
      }

      throw new HttpError(404, "NOT_FOUND", `Route ${req.method} ${pathname} not found.`);
    } catch (err) {
      if (err instanceof HttpError) {
        sendJson(res, err.status, {
          error: { code: err.code, message: err.message },
        });
        return;
      }
      console.error("Unhandled backend error:", err);
      sendJson(res, 500, {
        error: { code: "INTERNAL_ERROR", message: "An unexpected server error occurred." },
      });
    }
  };
}
