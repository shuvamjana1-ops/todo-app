import { randomUUID } from "node:crypto";
import { mkdir, readFile, rename, writeFile } from "node:fs/promises";
import path from "node:path";

function buildMeta(todos) {
  const completed = todos.reduce((count, item) => count + (item.completed ? 1 : 0), 0);
  return {
    total: todos.length,
    active: todos.length - completed,
    completed,
  };
}

function filterTodos(all, { status = "all", q = "" } = {}) {
  const search = q.trim().toLowerCase();
  const todos = all.filter((item) => {
    const matchesStatus =
      status === "all" ||
      (status === "active" && !item.completed) ||
      (status === "completed" && item.completed);
    const matchesSearch = !search || item.text.toLowerCase().includes(search);
    return matchesStatus && matchesSearch;
  });
  return { todos, meta: buildMeta(all) };
}

function createStoreOperations(readAll, writeAll) {
  let queue = Promise.resolve();

  function runExclusive(task) {
    const next = queue.then(task, task);
    queue = next.then(() => undefined, () => undefined);
    return next;
  }

  return {
    async list({ status = "all", q = "" } = {}) {
      return runExclusive(async () => {
        const all = await readAll();
        return filterTodos(all, { status, q });
      });
    },

    async create({ text }) {
      return runExclusive(async () => {
        const all = await readAll();
        const now = new Date().toISOString();
        const todo = {
          id: randomUUID(),
          text,
          completed: false,
          createdAt: now,
          updatedAt: now,
        };
        all.unshift(todo);
        await writeAll(all);
        return todo;
      });
    },

    async update(id, updates) {
      return runExclusive(async () => {
        const all = await readAll();
        const index = all.findIndex((item) => item.id === id);
        if (index === -1) return null;

        const updated = {
          ...all[index],
          ...updates,
          updatedAt: new Date().toISOString(),
        };
        all[index] = updated;
        await writeAll(all);
        return updated;
      });
    },

    async remove(id) {
      return runExclusive(async () => {
        const all = await readAll();
        const next = all.filter((item) => item.id !== id);
        if (next.length === all.length) return false;
        await writeAll(next);
        return true;
      });
    },

    async clearCompleted() {
      return runExclusive(async () => {
        const all = await readAll();
        const next = all.filter((item) => !item.completed);
        const deletedCount = all.length - next.length;
        if (deletedCount > 0) {
          await writeAll(next);
        }
        return deletedCount;
      });
    },

    async clearAll() {
      return runExclusive(async () => {
        await writeAll([]);
      });
    },
  };
}

/**
 * File-backed todo store with serialized writes to avoid lost updates.
 */
export function createTodoStore({ dataFile }) {
  async function readAll() {
    try {
      const raw = await readFile(dataFile, "utf8");
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? parsed : [];
    } catch (err) {
      if (err && err.code === "ENOENT") {
        return [];
      }
      throw err;
    }
  }

  async function writeAll(todos) {
    const dir = path.dirname(dataFile);
    await mkdir(dir, { recursive: true });
    const tempFile = `${dataFile}.${process.pid}.${randomUUID()}.tmp`;
    await writeFile(tempFile, JSON.stringify(todos, null, 2), "utf8");
    await rename(tempFile, dataFile);
  }

  return createStoreOperations(readAll, writeAll);
}

/**
 * In-memory todo store for ephemeral runs and isolated tests.
 */
export function createMemoryTodoStore(initialTodos = []) {
  let todos = structuredClone(initialTodos);
  return createStoreOperations(
    async () => todos,
    async (next) => {
      todos = next;
    },
  );
}

/**
 * Instantiate the configured storage driver.
 */
export function createStoreFromConfig(config) {
  if (config.storage === "memory") {
    return createMemoryTodoStore();
  }
  return createTodoStore({ dataFile: config.dataFile });
}
