import assert from "node:assert/strict";
import { mkdtemp, rm } from "node:fs/promises";
import http from "node:http";
import os from "node:os";
import path from "node:path";
import { after, before, describe, it } from "node:test";
import { createApp } from "../src/app.js";
import { createTodoStore } from "../src/store.js";

let tempDir;
let dataFile;
let server;
let baseUrl;

async function request(route, options = {}) {
  const response = await fetch(`${baseUrl}${route}`, {
    headers: { "Content-Type": "application/json", ...(options.headers ?? {}) },
    ...options,
  });
  const text = await response.text();
  const data = text ? JSON.parse(text) : null;
  return { status: response.status, headers: response.headers, data };
}

describe("Todo Backend API", () => {
  before(async () => {
    tempDir = await mkdtemp(path.join(os.tmpdir(), "todo-backend-test-"));
    dataFile = path.join(tempDir, "todos.json");
    const store = createTodoStore({ dataFile });
    server = http.createServer(createApp({ store }));
    await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
    const address = server.address();
    baseUrl = `http://127.0.0.1:${address.port}`;
  });

  after(async () => {
    await new Promise((resolve) => server.close(resolve));
    await rm(tempDir, { recursive: true, force: true });
  });

  it("returns health status and CORS headers", async () => {
    const res = await request("/api/health");
    assert.equal(res.status, 200);
    assert.deepEqual(res.data, { status: "ok" });
    assert.equal(res.headers.get("access-control-allow-origin"), "*");
  });

  it("supports full todo CRUD, filtering, persistence, and clear completed", async () => {
    const empty = await request("/api/todos");
    assert.equal(empty.status, 200);
    assert.deepEqual(empty.data, {
      todos: [],
      meta: { total: 0, active: 0, completed: 0 },
    });

    const createdOne = await request("/api/todos", {
      method: "POST",
      body: JSON.stringify({ text: "  Write API docs  " }),
    });
    assert.equal(createdOne.status, 201);
    assert.equal(createdOne.data.todo.text, "Write API docs");
    assert.equal(createdOne.data.todo.completed, false);

    const createdTwo = await request("/api/todos", {
      method: "POST",
      body: JSON.stringify({ text: "Build responsive UI" }),
    });
    assert.equal(createdTwo.status, 201);

    const updated = await request(`/api/todos/${createdOne.data.todo.id}`, {
      method: "PATCH",
      body: JSON.stringify({ completed: true, text: "Publish API docs" }),
    });
    assert.equal(updated.status, 200);
    assert.equal(updated.data.todo.completed, true);
    assert.equal(updated.data.todo.text, "Publish API docs");

    const activeOnly = await request("/api/todos?status=active");
    assert.equal(activeOnly.status, 200);
    assert.equal(activeOnly.data.todos.length, 1);
    assert.equal(activeOnly.data.todos[0].id, createdTwo.data.todo.id);
    assert.deepEqual(activeOnly.data.meta, { total: 2, active: 1, completed: 1 });

    const searched = await request("/api/todos?q=publish");
    assert.equal(searched.status, 200);
    assert.equal(searched.data.todos.length, 1);
    assert.equal(searched.data.todos[0].id, createdOne.data.todo.id);

    // Reload store from disk to verify persistence
    const reloadedStore = createTodoStore({ dataFile });
    const persisted = await reloadedStore.list();
    assert.equal(persisted.todos.length, 2);

    const cleared = await request("/api/todos/completed", { method: "DELETE" });
    assert.equal(cleared.status, 200);
    assert.deepEqual(cleared.data, { deletedCount: 1 });

    const deleted = await request(`/api/todos/${createdTwo.data.todo.id}`, {
      method: "DELETE",
    });
    assert.equal(deleted.status, 200);
    assert.deepEqual(deleted.data, { deleted: true, id: createdTwo.data.todo.id });

    const missing = await request(`/api/todos/${createdTwo.data.todo.id}`, {
      method: "DELETE",
    });
    assert.equal(missing.status, 404);
  });

  it("validates bad payloads cleanly", async () => {
    const emptyText = await request("/api/todos", {
      method: "POST",
      body: JSON.stringify({ text: "   " }),
    });
    assert.equal(emptyText.status, 400);
    assert.equal(emptyText.data.error.code, "VALIDATION_ERROR");

    const tooLong = await request("/api/todos", {
      method: "POST",
      body: JSON.stringify({ text: "a".repeat(121) }),
    });
    assert.equal(tooLong.status, 400);

    const badJson = await fetch(`${baseUrl}/api/todos`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: "{not-json",
    });
    assert.equal(badJson.status, 400);

    const malformedId = await request("/api/todos/%E0%A4%A", {
      method: "DELETE",
    });
    assert.equal(malformedId.status, 400);
    assert.equal(malformedId.data.error.code, "VALIDATION_ERROR");
  });
});
