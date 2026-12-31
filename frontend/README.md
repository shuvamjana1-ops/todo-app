# Frontend (`frontend/`)

Owned by the **Frontend Developer**. Built with plain HTML, CSS, and ES Modules (zero external runtime dependencies).

## Commands

```powershell
# Start static dev server on http://127.0.0.1:4173
npm --prefix frontend run dev

# Run frontend API client and markup checks
npm --prefix frontend test
```

## Structure

- `index.html` — Semantic page markup and task item template
- `styles.css` — Responsive layout (mobile & desktop) and editorial theme
- `src/api.js` — Typed/structured REST client for the backend API
- `src/app.js` — UI state, rendering, inline editing, filtering, and search
- `server.js` — Zero-dependency static dev server for local development
- `tests/ui.test.js` — Frontend API client & structure tests

By default, the frontend connects to `http://localhost:4000/api` (override via `<meta name="api-base-url" ...>` or `window.__TODO_API_URL__`).
See [docs/api-contract.md](../docs/api-contract.md) for the shared API specification.
