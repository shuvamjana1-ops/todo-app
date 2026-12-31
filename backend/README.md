# Backend (`backend/`)

Owned by the **Backend Developer**. Built with Node.js (zero external runtime dependencies) so it works consistently in local dev, Docker, and CI.

## Commands

```powershell
# Run with auto-reload during development
npm --prefix backend run dev

# Start server
npm --prefix backend start

# Syntax-check all backend modules
npm --prefix backend run check

# Run unit & integration tests
npm --prefix backend test

# Seed sample tasks (or pass --reset / --force)
npm --prefix backend run seed

# Check running server health
npm --prefix backend run healthcheck
```

## Configuration

Copy `.env.example` to `.env` (automatically loaded by `src/server.js` when present; ignored by Git):

| Variable | Default | Description |
| --- | --- | --- |
| `PORT` | `4000` | TCP port (`0`–`65535`) |
| `HOST` | `127.0.0.1` | Bind address (`0.0.0.0` in Docker/containers) |
| `CORS_ORIGIN` | `*` | `*`, a single origin, or comma-separated allowlist |
| `STORAGE` | `json` | Persistence driver: `json` or `memory` |
| `DATA_FILE` | `./data/todos.json` | JSON file path (relative to `backend/`) |
| `LOG_LEVEL` | `info` | `silent`, `error`, `info`, or `debug` |
| `MAX_BODY_BYTES` | `65536` | Maximum JSON request body size in bytes |
| `RATE_LIMIT_MAX` | `120` | Requests allowed per IP per window (`0` disables) |
| `RATE_LIMIT_WINDOW_MS` | `60000` | Rate limit window in milliseconds |
| `REQUEST_TIMEOUT_MS` | `15000` | HTTP request timeout in milliseconds |

## Docker

```powershell
docker build -t todo-backend ./backend
docker run --rm -p 4000:4000 -v todo-data:/app/data todo-backend
```

## Structure

- `src/config.js` — Environment loading and validation
- `src/server.js` — HTTP server bootstrap, timeouts, and graceful shutdown
- `src/app.js` — Routing, CORS allowlist, security headers, rate limiting, and error formatting
- `src/store.js` — Serialized JSON-file (`json`) and ephemeral (`memory`) storage drivers
- `src/validation.js` — Request payload validation
- `src/logger.js` — Level-filtered structured logging
- `src/rateLimit.js` — Fixed-window per-IP rate limiter
- `scripts/seed.mjs` — Local sample data seeder
- `scripts/healthcheck.mjs` — HTTP healthcheck script
- `tests/` — Config, middleware, and API integration tests

See [docs/api-contract.md](../docs/api-contract.md) for the shared API specification.
