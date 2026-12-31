import assert from "node:assert/strict";
import { mkdtemp, readFile, rm } from "node:fs/promises";
import http from "node:http";
import os from "node:os";
import path from "node:path";
import { after, before, describe, it } from "node:test";
import { fileURLToPath } from "node:url";
import { createApp } from "../../backend/src/app.js";
import { createTodoStore } from "../../backend/src/store.js";
import { ApiError, createTodoApi } from "../src/api.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const frontendRoot = path.resolve(__dirname, "..");

let tempDir;
let server;
let api;

describe("Frontend API client and assets", () => {
  before(async () => {
    tempDir = await mkdtemp(path.join(os.tmpdir(), "todo-frontend-test-"));
    const store = createTodoStore({ dataFile: path.join(tempDir, "todos.json") });
    server = http.createServer(createApp({ store }));
    await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
    const address = server.address();
    api = createTodoApi(`http://127.0.0.1:${address.port}/api`);
  });

  after(async () => {
    await new Promise((resolve) => server.close(resolve));
    await rm(tempDir, { recursive: true, force: true });
  });

  it("interacts with backend API contract end-to-end", async () => {
    const initial = await api.listTodos();
    assert.deepEqual(initial, { todos: [], meta: { total: 0, active: 0, completed: 0 } });

    const created = await api.createTodo("Test frontend client");
    assert.equal(created.todo.text, "Test frontend client");

    const updated = await api.updateTodo(created.todo.id, { completed: true });
    assert.equal(updated.todo.completed, true);

    const cleared = await api.clearCompleted();
    assert.equal(cleared.deletedCount, 1);
  });

  it("surfaces server validation errors as ApiError", async () => {
    await assert.rejects(
      () => api.createTodo("   "),
      (err) => err instanceof ApiError && err.status === 400 && err.code === "VALIDATION_ERROR",
    );
  });

  it("ships valid HTML and responsive mobile CSS rules", async () => {
    const html = await readFile(path.join(frontendRoot, "index.html"), "utf8");
    const css = await readFile(path.join(frontendRoot, "styles.css"), "utf8");

    assert.match(html, /<meta name="viewport"/);
    assert.match(html, /<script type="module" src="src\/app\.js"><\/script>/);
    assert.match(css, /@media \(max-width: 600px\)/);
    assert.match(css, /overflow-x:\s*hidden/);
  });
});
