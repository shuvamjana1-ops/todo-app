# Todo App Workspace

- Monorepo split into `backend/` (Node.js REST API + JSON persistence) and `frontend/` (plain HTML, CSS, and ES Module JS).
- Keep `backend/` and `frontend/` decoupled through `docs/api-contract.md` so both developers can work in parallel without merge conflicts.
- Avoid external runtime dependencies unless strictly necessary.
- Keep the frontend interface responsive (320px mobile through desktop) and accessible.
- Validate changes with `npm test` and in a browser against the running backend and frontend servers.
