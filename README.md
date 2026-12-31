# Todo App (Two-Developer Monorepo)

A responsive todo application structured as a single GitHub repository where **Developer 1 (Backend)** and **Developer 2 (Frontend)** work independently without merge conflicts.

## Repository Layout

```text
todo_app/
├── backend/                # Developer 1: Node.js REST API & persistence
│   ├── src/
│   ├── tests/
│   └── README.md
├── frontend/               # Developer 2: Responsive HTML/CSS/JS UI
│   ├── src/
│   ├── tests/
│   └── README.md
├── docs/
│   └── api-contract.md     # Shared REST API specification
├── scripts/
│   └── dev.mjs             # Runs backend + frontend together
├── .github/
│   ├── CODEOWNERS
│   └── PULL_REQUEST_TEMPLATE.md
```

CI workflow template is included at [docs/ci.yml.example](docs/ci.yml.example) (copy it to `.github/workflows/ci.yml` in GitHub or with a token that has `workflow` scope).

## Quick Start

Requires Node.js 20+ (tested on Node 22). No `npm install` needed—zero external runtime dependencies.

### Run both backend & frontend together

```powershell
npm start
```

- Frontend: `http://127.0.0.1:4173`
- Backend API: `http://127.0.0.1:4000/api`

### Run separately (per developer)

```powershell
# Developer 1 (Backend)
npm run dev:backend

# Developer 2 (Frontend)
npm run dev:frontend
```

### Run all tests

```powershell
npm test
```

## Two-Developer Git & GitHub Workflow

1. **Both developers clone the same repository** and pull latest `main`:
   ```powershell
   git checkout main
   git pull origin main
   ```
2. **Create focused feature branches** in your own directory:
   - Backend developer edits only `backend/` on a branch like `feat/backend-validation`
   - Frontend developer edits only `frontend/` on a branch like `feat/frontend-filters`
3. **Coordinate API changes** in [docs/api-contract.md](docs/api-contract.md) via a small PR before both teams build against new fields.
4. **Push branch and open a Pull Request** to `main`:
   ```powershell
   git push -u origin feat/backend-validation
   ```
5. **CI & Code Review**: Once `.github/workflows/ci.yml` is enabled from [docs/ci.yml.example](docs/ci.yml.example), GitHub Actions runs both `test-backend` and `test-frontend` on every PR, and `.github/CODEOWNERS` routes reviews to the right owner.

## Connecting to a GitHub Remote

```powershell
git remote add origin https://github.com/<your-org-or-user>/<your-repo>.git
git push -u origin main
```
