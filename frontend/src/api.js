export class ApiError extends Error {
  constructor(message, { status = 0, code = "NETWORK_ERROR" } = {}) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

/**
 * Resolve the API base URL from window config, meta tag, or default local backend.
 */
export function resolveApiBaseUrl() {
  if (typeof window !== "undefined" && typeof window.__TODO_API_URL__ === "string") {
    return window.__TODO_API_URL__.replace(/\/+$/, "");
  }
  if (typeof document !== "undefined") {
    const meta = document.querySelector('meta[name="api-base-url"]');
    if (meta?.content) {
      return meta.content.replace(/\/+$/, "");
    }
  }
  return "http://127.0.0.1:4000/api";
}

/**
 * Create a REST client matching docs/api-contract.md.
 */
export function createTodoApi(baseUrl = resolveApiBaseUrl(), fetchImpl = fetch) {
  async function request(path, options = {}) {
    let response;
    try {
      response = await fetchImpl(`${baseUrl}${path}`, {
        headers: {
          "Content-Type": "application/json",
          ...(options.headers ?? {}),
        },
        ...options,
      });
    } catch {
      throw new ApiError("Cannot reach the backend server. Make sure the backend is running.");
    }

    let payload = null;
    try {
      payload = await response.json();
    } catch {
      payload = null;
    }

    if (!response.ok) {
      const message = payload?.error?.message ?? `Request failed with status ${response.status}.`;
      const code = payload?.error?.code ?? "API_ERROR";
      throw new ApiError(message, { status: response.status, code });
    }

    return payload;
  }

  return {
    listTodos({ status = "all", q = "" } = {}) {
      const params = new URLSearchParams();
      if (status) params.set("status", status);
      if (q) params.set("q", q);
      return request(`/todos?${params.toString()}`);
    },

    createTodo(text) {
      return request("/todos", {
        method: "POST",
        body: JSON.stringify({ text }),
      });
    },

    updateTodo(id, updates) {
      return request(`/todos/${encodeURIComponent(id)}`, {
        method: "PATCH",
        body: JSON.stringify(updates),
      });
    },

    deleteTodo(id) {
      return request(`/todos/${encodeURIComponent(id)}`, {
        method: "DELETE",
      });
    },

    clearCompleted() {
      return request("/todos/completed", {
        method: "DELETE",
      });
    },
  };
}
