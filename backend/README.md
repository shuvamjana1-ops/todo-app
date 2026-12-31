# Backend (`backend/`)

Owned by the **Backend Developer**. Built with Node.js (zero external runtime dependencies) so it works consistently in local dev and CI.

## Commands

```powershell
# Run with auto-reload during development
npm --prefix backend run dev

# Start server
npm --prefix backend start

# Run integration tests
npm --prefix backend test
```

## Structure

- `src/server.js` — Process entry point and environment configuration
- `src/app.js` — HTTP routing, CORS headers, and error formatting
- `src/store.js` — Serialized JSON-file persistence (`backend/data/todos.json`)
- `src/validation.js` — Request payload validation
- `tests/todos.test.js` — End-to-end API integration tests

See [docs/api-contract.md](../docs/api-contract.md) for the shared API specification.
