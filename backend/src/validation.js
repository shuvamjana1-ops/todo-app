export const MAX_TODO_LENGTH = 120;

function isPlainObject(value) {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

/**
 * Validate POST /api/todos payload.
 */
export function validateCreatePayload(body) {
  if (!isPlainObject(body)) {
    return { ok: false, error: "Request body must be a JSON object." };
  }
  if (typeof body.text !== "string") {
    return { ok: false, error: "Task text must be a string." };
  }
  const text = body.text.trim();
  if (!text) {
    return { ok: false, error: "Task text is required." };
  }
  if (text.length > MAX_TODO_LENGTH) {
    return { ok: false, error: `Task text must be ${MAX_TODO_LENGTH} characters or fewer.` };
  }
  return { ok: true, value: { text } };
}

/**
 * Validate PATCH /api/todos/:id payload.
 */
export function validatePatchPayload(body) {
  if (!isPlainObject(body)) {
    return { ok: false, error: "Request body must be a JSON object." };
  }

  const updates = {};

  if (Object.hasOwn(body, "text")) {
    if (typeof body.text !== "string") {
      return { ok: false, error: "Task text must be a string." };
    }
    const text = body.text.trim();
    if (!text) {
      return { ok: false, error: "Task text cannot be empty." };
    }
    if (text.length > MAX_TODO_LENGTH) {
      return { ok: false, error: `Task text must be ${MAX_TODO_LENGTH} characters or fewer.` };
    }
    updates.text = text;
  }

  if (Object.hasOwn(body, "completed")) {
    if (typeof body.completed !== "boolean") {
      return { ok: false, error: "Completed status must be a boolean." };
    }
    updates.completed = body.completed;
  }

  if (Object.keys(updates).length === 0) {
    return { ok: false, error: "Provide at least one field to update (text or completed)." };
  }

  return { ok: true, value: updates };
}
