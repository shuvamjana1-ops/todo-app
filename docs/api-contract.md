# API Contract

Shared contract between the **backend** (`backend/`) and **frontend** (`frontend/`) teams.
Changes to endpoints or payload shapes should be coordinated via pull request and reviewed by both owners.

Base URL (local development): `http://localhost:4000/api`

## Data Model

### Todo

```json
{
  "id": "550e8400-e29b-41d4-a716-446655440000",
  "text": "Buy groceries",
  "completed": false,
  "createdAt": "2026-12-31T18:35:00.000Z",
  "updatedAt": "2026-12-31T18:35:00.000Z"
}
```

- `id`: `string` (UUID)
- `text`: `string` (trimmed, 1–120 characters)
- `completed`: `boolean`
- `createdAt`: ISO-8601 UTC timestamp
- `updatedAt`: ISO-8601 UTC timestamp

### Error Response

All `4xx` / `5xx` errors return JSON:

```json
{
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "Task text is required."
  }
}
```

## Endpoints

### `GET /api/health`

Health check for local dev and CI.

- **200 OK**: `{ "status": "ok" }`

### `GET /api/todos`

Returns all todos ordered newest first. Supports optional query params:
- `status`: `all` (default) | `active` | `completed`
- `q`: case-insensitive substring filter on `text`

- **200 OK**:
  ```json
  {
    "todos": [],
    "meta": {
      "total": 0,
      "active": 0,
      "completed": 0
    }
  }
  ```

### `POST /api/todos`

Create a new todo.

- **Request body**:
  ```json
  {
    "text": "Ship monorepo setup"
  }
  ```
- **201 Created**: `{ "todo": { ... } }`
- **400 Bad Request**: empty text, non-string text, or > 120 characters.

### `PATCH /api/todos/:id`

Update `text` and/or `completed` on an existing todo.

- **Request body** (at least one field required):
  ```json
  {
    "text": "Updated task text",
    "completed": true
  }
  ```
- **200 OK**: `{ "todo": { ... } }`
- **400 Bad Request**: invalid payload.
- **404 Not Found**: unknown `id`.

### `DELETE /api/todos/completed`

Delete all completed todos.

- **200 OK**: `{ "deletedCount": 2 }`

### `DELETE /api/todos/:id`

Delete a single todo by `id`.

- **200 OK**: `{ "deleted": true, "id": "..." }`
- **404 Not Found**: unknown `id`.
