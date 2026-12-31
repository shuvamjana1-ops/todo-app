import { createTodoApi } from "./api.js";

const api = createTodoApi();

const todoForm = document.querySelector("#todoForm");
const todoInput = document.querySelector("#todoInput");
const addButton = document.querySelector("#addButton");
const todoList = document.querySelector("#todoList");
const todoTemplate = document.querySelector("#todoTemplate");
const searchInput = document.querySelector("#searchInput");
const filterButtons = [...document.querySelectorAll(".filter")];
const clearCompletedButton = document.querySelector("#clearCompleted");
const taskCount = document.querySelector("#taskCount");
const progressRing = document.querySelector("#progressRing");
const progressPercent = document.querySelector("#progressPercent");
const dateLabel = document.querySelector("#dateLabel");
const emptyState = document.querySelector("#emptyState");
const emptyTitle = document.querySelector("#emptyTitle");
const emptyCopy = document.querySelector("#emptyCopy");
const statusBanner = document.querySelector("#statusBanner");
const statusMessage = document.querySelector("#statusMessage");
const retryButton = document.querySelector("#retryButton");

let tasks = [];
let meta = { total: 0, active: 0, completed: 0 };
let activeFilter = "all";
let searchTerm = "";
let isLoading = false;
let searchDebounceId = null;

function setError(message) {
  if (!message) {
    statusBanner.hidden = true;
    return;
  }
  statusMessage.textContent = message;
  statusBanner.hidden = false;
}

function updateSummary() {
  const { total, active, completed } = meta;
  const percentage = total ? Math.round((completed / total) * 100) : 0;

  taskCount.textContent = `${active} ${active === 1 ? "task" : "tasks"} left`;
  progressPercent.textContent = `${percentage}%`;
  progressRing.style.setProperty("--progress", `${percentage * 3.6}deg`);
  progressRing.setAttribute("aria-label", `${percentage}% of tasks complete`);
  clearCompletedButton.disabled = completed === 0;
}

function updateEmptyState() {
  const isEmpty = tasks.length === 0;
  emptyState.hidden = !isEmpty;
  if (!isEmpty) return;

  if (isLoading) {
    emptyTitle.textContent = "Loading tasks";
    emptyCopy.textContent = "Connecting to the task server.";
  } else if (searchTerm) {
    emptyTitle.textContent = "No matching tasks";
    emptyCopy.textContent = "Try a different search.";
  } else if (activeFilter === "completed") {
    emptyTitle.textContent = "No completed tasks";
    emptyCopy.textContent = "Finish something and it will show up here.";
  } else if (activeFilter === "active") {
    emptyTitle.textContent = "All clear";
    emptyCopy.textContent = "There are no active tasks left.";
  } else {
    emptyTitle.textContent = "Nothing on your list";
    emptyCopy.textContent = "Add a task to get started.";
  }
}

function render() {
  todoList.replaceChildren();

  tasks.forEach((task) => {
    const fragment = todoTemplate.content.cloneNode(true);
    const item = fragment.querySelector(".todo-item");
    const checkButton = fragment.querySelector(".check-button");
    const textSpan = fragment.querySelector(".todo-text");
    const editInput = fragment.querySelector(".todo-edit");
    const editButton = fragment.querySelector(".edit-button");
    const deleteButton = fragment.querySelector(".delete-button");

    item.dataset.id = task.id;
    item.classList.toggle("is-completed", task.completed);
    textSpan.textContent = task.text;
    editInput.value = task.text;
    checkButton.setAttribute("aria-label", task.completed ? "Mark task active" : "Mark task complete");

    const beginEdit = () => {
      item.classList.add("is-editing");
      textSpan.hidden = true;
      editInput.hidden = false;
      editInput.value = task.text;
      editInput.focus();
      editInput.select();
    };

    const endEdit = () => {
      item.classList.remove("is-editing");
      editInput.hidden = true;
      textSpan.hidden = false;
    };

    let editCommitted = false;

    const commitEdit = async () => {
      if (editCommitted || editInput.hidden) return;
      editCommitted = true;

      const nextText = editInput.value.trim();
      endEdit();

      if (!nextText || nextText === task.text) {
        return;
      }

      try {
        setError(null);
        await api.updateTodo(task.id, { text: nextText });
        await refreshTodos();
      } catch (err) {
        setError(err.message);
      }
    };

    checkButton.addEventListener("click", async () => {
      try {
        setError(null);
        await api.updateTodo(task.id, { completed: !task.completed });
        await refreshTodos();
      } catch (err) {
        setError(err.message);
      }
    });

    editButton.addEventListener("click", () => {
      editCommitted = false;
      beginEdit();
    });

    textSpan.addEventListener("dblclick", () => {
      editCommitted = false;
      beginEdit();
    });

    editInput.addEventListener("blur", commitEdit);
    editInput.addEventListener("keydown", (event) => {
      if (event.key === "Enter") {
        event.preventDefault();
        editInput.blur();
      }
      if (event.key === "Escape") {
        editCommitted = true;
        editInput.value = task.text;
        endEdit();
      }
    });

    deleteButton.addEventListener("click", async () => {
      try {
        setError(null);
        await api.deleteTodo(task.id);
        await refreshTodos();
      } catch (err) {
        setError(err.message);
      }
    });

    todoList.append(fragment);
  });

  updateSummary();
  updateEmptyState();
}

async function refreshTodos() {
  isLoading = true;
  if (tasks.length === 0) updateEmptyState();

  try {
    const data = await api.listTodos({ status: activeFilter, q: searchTerm });
    tasks = data.todos;
    meta = data.meta;
    setError(null);
  } catch (err) {
    setError(err.message);
  } finally {
    isLoading = false;
    render();
  }
}

todoForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  const text = todoInput.value.trim();
  if (!text) return;

  addButton.disabled = true;
  try {
    setError(null);
    await api.createTodo(text);
    todoInput.value = "";
    await refreshTodos();
    todoInput.focus();
  } catch (err) {
    setError(err.message);
  } finally {
    addButton.disabled = false;
  }
});

filterButtons.forEach((button) => {
  button.addEventListener("click", async () => {
    activeFilter = button.dataset.filter;
    filterButtons.forEach((candidate) => {
      const isSelected = candidate === button;
      candidate.classList.toggle("is-active", isSelected);
      candidate.setAttribute("aria-pressed", String(isSelected));
    });
    await refreshTodos();
  });
});

searchInput.addEventListener("input", () => {
  searchTerm = searchInput.value.trim().toLowerCase();
  clearTimeout(searchDebounceId);
  searchDebounceId = setTimeout(() => {
    refreshTodos();
  }, 150);
});

clearCompletedButton.addEventListener("click", async () => {
  try {
    setError(null);
    await api.clearCompleted();
    await refreshTodos();
  } catch (err) {
    setError(err.message);
  }
});

retryButton.addEventListener("click", () => {
  refreshTodos();
});

const today = new Intl.DateTimeFormat(undefined, {
  weekday: "long",
  month: "short",
  day: "numeric",
}).format(new Date());
dateLabel.textContent = today;

refreshTodos();
