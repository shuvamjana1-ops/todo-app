import { createTodoApi } from "./api.js";

const api = createTodoApi();

const MAX_LENGTH = 120;
const RING_CIRCUMFERENCE = 2 * Math.PI * 26;
const REDUCED_MOTION = () =>
  window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

const VIEW_COPY = {
  all: {
    title: "All tasks",
    subtitle: "Capture what matters and finish it with focus.",
  },
  active: {
    title: "Active tasks",
    subtitle: "Everything currently open and waiting for your attention.",
  },
  completed: {
    title: "Completed",
    subtitle: "Finished work from your list. Clear it whenever you are ready.",
  },
};

const composer = document.querySelector(".composer");
const todoForm = document.querySelector("#todoForm");
const todoInput = document.querySelector("#todoInput");
const addButton = document.querySelector("#addButton");
const charCounter = document.querySelector("#charCounter");
const quickAddButton = document.querySelector("#quickAddButton");
const todoList = document.querySelector("#todoList");
const todoTemplate = document.querySelector("#todoTemplate");
const skeletonList = document.querySelector("#skeletonList");
const searchInput = document.querySelector("#searchInput");
const clearSearchButton = document.querySelector("#clearSearchButton");
const sortSelect = document.querySelector("#sortSelect");
const toolbarFilterButtons = [...document.querySelectorAll(".filter")];
const navFilterButtons = [...document.querySelectorAll(".nav-filter")];
const filterIndicator = document.querySelector("#filterIndicator");
const navIndicator = document.querySelector("#navIndicator");
const navCountAll = document.querySelector("#navCountAll");
const navCountActive = document.querySelector("#navCountActive");
const navCountCompleted = document.querySelector("#navCountCompleted");
const clearCompletedButton = document.querySelector("#clearCompleted");
const taskCount = document.querySelector("#taskCount");
const progressRing = document.querySelector("#progressRing");
const progressArc = document.querySelector("#progressArc");
const progressPercent = document.querySelector("#progressPercent");
const progressRatio = document.querySelector("#progressRatio");
const progressNote = document.querySelector("#progressNote");
const viewTitle = document.querySelector("#viewTitle");
const viewSubtitle = document.querySelector("#viewSubtitle");
const dateLabel = document.querySelector("#dateLabel");
const emptyState = document.querySelector("#emptyState");
const emptyTitle = document.querySelector("#emptyTitle");
const emptyCopy = document.querySelector("#emptyCopy");
const emptyActionButton = document.querySelector("#emptyActionButton");
const statusBanner = document.querySelector("#statusBanner");
const statusMessage = document.querySelector("#statusMessage");
const retryButton = document.querySelector("#retryButton");
const themeToggle = document.querySelector("#themeToggle");
const themeToggleLabel = document.querySelector("#themeToggleLabel");
const themeColorMeta = document.querySelector("#themeColorMeta");
const toast = document.querySelector("#toast");
const toastMessage = document.querySelector("#toastMessage");
const toastAction = document.querySelector("#toastAction");
const toastProgress = document.querySelector("#toastProgress");

let tasks = [];
let meta = { total: 0, active: 0, completed: 0 };
let prevMeta = { total: 0, active: 0, completed: 0 };
let prevPercent = 0;
let activeFilter = "all";
let searchTerm = "";
let sortMode = "newest";
let isInitialLoad = true;
let isLoading = false;
let searchDebounceId = null;
let toastTimerId = null;
let toastHideTimerId = null;
let pendingUndoTask = null;
let justCompletedId = null;
let newlyCreatedId = null;
let hasRenderedOnce = false;

function setError(message) {
  if (!message) {
    statusBanner.hidden = true;
    return;
  }
  statusMessage.textContent = message;
  statusBanner.hidden = false;
}

function replayClass(element, className) {
  if (!element || REDUCED_MOTION()) return;
  element.classList.remove(className);
  void element.offsetWidth;
  element.classList.add(className);
}

function showToast(message, { actionLabel = null, onAction = null, duration = 3600 } = {}) {
  clearTimeout(toastTimerId);
  clearTimeout(toastHideTimerId);
  toast.classList.remove("is-hiding");
  toastMessage.textContent = message;

  if (actionLabel && onAction) {
    toastAction.textContent = actionLabel;
    toastAction.hidden = false;
    toastAction.onclick = async () => {
      hideToast();
      await onAction();
    };
  } else {
    toastAction.hidden = true;
    toastAction.onclick = null;
  }

  toast.hidden = false;
  toastProgress.style.setProperty("--toast-duration", `${duration}ms`);
  toastProgress.classList.remove("is-running");
  void toastProgress.offsetWidth;
  toastProgress.classList.add("is-running");

  toastTimerId = setTimeout(hideToast, duration);
}

function hideToast() {
  clearTimeout(toastTimerId);
  clearTimeout(toastHideTimerId);
  toastAction.onclick = null;
  if (toast.hidden) {
    pendingUndoTask = null;
    return;
  }
  if (REDUCED_MOTION()) {
    toast.hidden = true;
    toast.classList.remove("is-hiding");
    pendingUndoTask = null;
    return;
  }
  toast.classList.add("is-hiding");
  toastHideTimerId = setTimeout(() => {
    toast.hidden = true;
    toast.classList.remove("is-hiding");
    toastProgress.classList.remove("is-running");
    pendingUndoTask = null;
  }, 190);
}

function applyTheme(theme) {
  const next = theme === "dark" ? "dark" : "light";
  document.documentElement.dataset.theme = next;
  if (themeColorMeta) {
    themeColorMeta.setAttribute("content", next === "dark" ? "#0b1120" : "#f8fafc");
  }
  const label = next === "dark" ? "Light" : "Dark";
  themeToggleLabel.textContent = label;
  themeToggle.setAttribute("aria-label", `Switch to ${label.toLowerCase()} theme`);
  try {
    localStorage.setItem("daymark-theme", next);
  } catch {
    // Ignore storage errors in restricted contexts.
  }
}

function toggleThemeWithTransition(event) {
  const current = document.documentElement.dataset.theme === "dark" ? "dark" : "light";
  const next = current === "dark" ? "light" : "dark";

  if (!document.startViewTransition || REDUCED_MOTION()) {
    applyTheme(next);
    return;
  }

  const rect = themeToggle.getBoundingClientRect();
  const x = event.clientX || rect.left + rect.width / 2;
  const y = event.clientY || rect.top + rect.height / 2;
  const endRadius = Math.hypot(
    Math.max(x, window.innerWidth - x),
    Math.max(y, window.innerHeight - y),
  );

  const transition = document.startViewTransition(() => {
    applyTheme(next);
  });

  transition.ready
    .then(() => {
      document.documentElement.animate(
        {
          clipPath: [
            `circle(0px at ${x}px ${y}px)`,
            `circle(${endRadius}px at ${x}px ${y}px)`,
          ],
        },
        {
          duration: 420,
          easing: "cubic-bezier(0.22, 1, 0.36, 1)",
          pseudoElement: "::view-transition-new(root)",
        },
      );
    })
    .catch(() => {
      // Safe fallback when transition is interrupted.
    });
}

function positionIndicators({ instant = false } = {}) {
  const activeToolbar = toolbarFilterButtons.find((b) => b.dataset.filter === activeFilter);
  if (activeToolbar && filterIndicator) {
    if (instant) filterIndicator.style.transition = "none";
    filterIndicator.style.width = `${activeToolbar.offsetWidth}px`;
    filterIndicator.style.transform = `translateX(${activeToolbar.offsetLeft}px)`;
    filterIndicator.style.opacity = "1";
    if (instant) {
      void filterIndicator.offsetWidth;
      filterIndicator.style.transition = "";
    }
  }

  const activeNav = navFilterButtons.find((b) => b.dataset.filter === activeFilter);
  if (activeNav && navIndicator) {
    if (instant) navIndicator.style.transition = "none";
    navIndicator.style.height = `${activeNav.offsetHeight}px`;
    navIndicator.style.transform = `translateY(${activeNav.offsetTop}px)`;
    navIndicator.style.opacity = "1";
    if (instant) {
      void navIndicator.offsetWidth;
      navIndicator.style.transition = "";
    }
  }
}

function updateCharCounter() {
  const len = todoInput.value.length;
  charCounter.textContent = `${len}/${MAX_LENGTH}`;
  charCounter.classList.toggle("is-warn", len >= 96 && len < MAX_LENGTH);
  charCounter.classList.toggle("is-limit", len >= MAX_LENGTH);
  addButton.disabled = todoInput.value.trim().length === 0;
}

function formatRelativeTime(isoString) {
  if (!isoString) return "";
  const time = new Date(isoString).getTime();
  if (Number.isNaN(time)) return "";

  const diffSeconds = Math.round((Date.now() - time) / 1000);
  if (diffSeconds < 45) return "Just now";
  if (diffSeconds < 3600) {
    const mins = Math.max(1, Math.floor(diffSeconds / 60));
    return `${mins}m ago`;
  }
  if (diffSeconds < 86400) {
    const hours = Math.floor(diffSeconds / 3600);
    return `${hours}h ago`;
  }
  return new Intl.DateTimeFormat(undefined, {
    month: "short",
    day: "numeric",
  }).format(new Date(time));
}

function formatTaskMeta(task) {
  const wasEdited = task.updatedAt && task.createdAt && task.updatedAt !== task.createdAt;
  if (task.completed) {
    return `Completed · ${formatRelativeTime(task.updatedAt || task.createdAt)}`;
  }
  if (wasEdited) {
    return `Edited ${formatRelativeTime(task.updatedAt)}`;
  }
  return `Added ${formatRelativeTime(task.createdAt)}`;
}

function getSortedTasks(list) {
  const copy = [...list];
  if (sortMode === "oldest") {
    copy.sort((a, b) => new Date(a.createdAt) - new Date(b.createdAt));
  } else if (sortMode === "alpha") {
    copy.sort((a, b) => a.text.localeCompare(b.text, undefined, { sensitivity: "base" }));
  } else {
    copy.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
  }
  return copy;
}

function updateSummary() {
  const { total, active, completed } = meta;
  const percentage = total ? Math.round((completed / total) * 100) : 0;
  const offset = RING_CIRCUMFERENCE * (1 - percentage / 100);

  navCountAll.textContent = String(total);
  navCountActive.textContent = String(active);
  navCountCompleted.textContent = String(completed);

  if (hasRenderedOnce) {
    if (total !== prevMeta.total) replayClass(navCountAll, "is-bump");
    if (active !== prevMeta.active) replayClass(navCountActive, "is-bump");
    if (completed !== prevMeta.completed) replayClass(navCountCompleted, "is-bump");
    if (percentage !== prevPercent) replayClass(progressPercent, "is-bump");
  }

  prevMeta = { total, active, completed };
  prevPercent = percentage;

  taskCount.textContent = `${active} ${active === 1 ? "task" : "tasks"} left · ${completed} done`;
  progressPercent.textContent = `${percentage}%`;
  progressArc.style.strokeDashoffset = String(offset);
  progressRing.setAttribute("aria-label", `${percentage}% of tasks complete`);
  progressRatio.textContent = `${completed} of ${total} done`;

  if (total === 0) {
    progressNote.textContent = "Add tasks to plan your day.";
  } else if (active === 0) {
    progressNote.textContent = "Everything on your list is complete.";
  } else if (percentage >= 60) {
    progressNote.textContent = "Solid momentum — almost there.";
  } else {
    progressNote.textContent = `${active} ${active === 1 ? "item" : "items"} remaining today.`;
  }

  clearCompletedButton.disabled = completed === 0;
}

function updateViewHeader({ animate = false } = {}) {
  const copy = VIEW_COPY[activeFilter] ?? VIEW_COPY.all;
  viewTitle.textContent = copy.title;
  viewSubtitle.textContent = copy.subtitle;
  if (animate) {
    replayClass(viewTitle, "title-swap");
    replayClass(viewSubtitle, "title-swap");
  }
}

function syncFilterButtons({ instant = false } = {}) {
  [...toolbarFilterButtons, ...navFilterButtons].forEach((button) => {
    const isSelected = button.dataset.filter === activeFilter;
    button.classList.toggle("is-active", isSelected);
    button.setAttribute("aria-pressed", String(isSelected));
  });
  positionIndicators({ instant });
}

function updateEmptyState() {
  const showSkeleton = isInitialLoad && isLoading;
  skeletonList.hidden = !showSkeleton;

  const isEmpty = !showSkeleton && tasks.length === 0;
  emptyState.hidden = !isEmpty;
  if (!isEmpty) return;

  if (searchTerm) {
    emptyTitle.textContent = "No matching tasks";
    emptyCopy.textContent = `Nothing matches "${searchTerm}". Try another keyword or clear your search.`;
    emptyActionButton.textContent = "Clear search";
    emptyActionButton.hidden = false;
    emptyActionButton.onclick = () => {
      searchInput.value = "";
      searchTerm = "";
      clearSearchButton.hidden = true;
      refreshTodos();
      searchInput.focus();
    };
  } else if (activeFilter === "completed") {
    emptyTitle.textContent = "No completed tasks yet";
    emptyCopy.textContent = "Check off an active task and it will appear here.";
    emptyActionButton.textContent = "View active tasks";
    emptyActionButton.hidden = false;
    emptyActionButton.onclick = () => setFilter("active");
  } else if (activeFilter === "active") {
    emptyTitle.textContent = "All clear";
    emptyCopy.textContent = "You have no active tasks remaining.";
    emptyActionButton.textContent = "Add a task";
    emptyActionButton.hidden = false;
    emptyActionButton.onclick = () => todoInput.focus();
  } else {
    emptyTitle.textContent = "Your list is empty";
    emptyCopy.textContent = "Add a task above to start planning your day.";
    emptyActionButton.textContent = "Add your first task";
    emptyActionButton.hidden = false;
    emptyActionButton.onclick = () => todoInput.focus();
  }
}

function captureItemRects() {
  const rects = new Map();
  if (REDUCED_MOTION()) return rects;
  todoList.querySelectorAll(".todo-item[data-id]").forEach((el) => {
    rects.set(el.dataset.id, el.getBoundingClientRect());
  });
  return rects;
}

function playFlipAnimations(prevRects) {
  if (REDUCED_MOTION() || prevRects.size === 0) return;
  todoList.querySelectorAll(".todo-item[data-id]").forEach((el) => {
    const prev = prevRects.get(el.dataset.id);
    if (!prev) return;
    const next = el.getBoundingClientRect();
    const dy = prev.top - next.top;
    if (Math.abs(dy) < 1) return;

    el.style.transition = "none";
    el.style.transform = `translateY(${dy}px)`;
    requestAnimationFrame(() => {
      el.style.transition = "transform 340ms cubic-bezier(0.22, 1, 0.36, 1)";
      el.style.transform = "translateY(0)";
    });
  });
}

function render({ animateEnter = false } = {}) {
  const prevRects = captureItemRects();
  const existingIds = new Set([...prevRects.keys()]);
  todoList.replaceChildren();
  const visibleTasks = getSortedTasks(tasks);

  if (!(isInitialLoad && isLoading)) {
    visibleTasks.forEach((task, index) => {
      const fragment = todoTemplate.content.cloneNode(true);
      const item = fragment.querySelector(".todo-item");
      const checkButton = fragment.querySelector(".check-button");
      const displayBlock = fragment.querySelector(".todo-display");
      const textSpan = fragment.querySelector(".todo-text");
      const textInner = fragment.querySelector(".todo-text-inner");
      const metaSpan = fragment.querySelector(".todo-meta");
      const editRow = fragment.querySelector(".todo-edit-row");
      const editInput = fragment.querySelector(".todo-edit");
      const saveButton = fragment.querySelector(".edit-save");
      const cancelButton = fragment.querySelector(".edit-cancel");
      const editButton = fragment.querySelector(".edit-button");
      const deleteButton = fragment.querySelector(".delete-button");

      item.dataset.id = task.id;
      item.classList.toggle("is-completed", task.completed);

      const isNewItem = task.id === newlyCreatedId || (!hasRenderedOnce && animateEnter);
      if (isNewItem || (!existingIds.has(task.id) && animateEnter)) {
        item.classList.add("is-entering");
        item.style.setProperty("--row-index", String(Math.min(index, 8)));
      }

      if (task.id === justCompletedId && task.completed) {
        item.classList.add("is-just-completed");
      }

      textInner.textContent = task.text;
      metaSpan.textContent = formatTaskMeta(task);
      editInput.value = task.text;
      checkButton.setAttribute(
        "aria-label",
        task.completed ? "Mark task active" : "Mark task complete",
      );

      let editActive = false;

      const beginEdit = () => {
        if (editActive) return;
        editActive = true;
        item.classList.add("is-editing");
        displayBlock.hidden = true;
        editRow.hidden = false;
        editInput.value = task.text;
        editInput.focus();
        editInput.select();
      };

      const endEdit = () => {
        editActive = false;
        item.classList.remove("is-editing");
        editRow.hidden = true;
        displayBlock.hidden = false;
      };

      const commitEdit = async () => {
        if (!editActive) return;
        const nextText = editInput.value.trim();
        endEdit();

        if (!nextText || nextText === task.text) {
          return;
        }

        try {
          setError(null);
          await api.updateTodo(task.id, { text: nextText });
          await refreshTodos();
          showToast("Task updated", { duration: 2200 });
        } catch (err) {
          setError(err.message);
        }
      };

      const cancelEdit = () => {
        if (!editActive) return;
        editInput.value = task.text;
        endEdit();
      };

      checkButton.addEventListener("click", async () => {
        const nextCompleted = !task.completed;
        justCompletedId = nextCompleted ? task.id : null;
        try {
          setError(null);
          await api.updateTodo(task.id, { completed: nextCompleted });
          await refreshTodos();
        } catch (err) {
          justCompletedId = null;
          setError(err.message);
        }
      });

      editButton.addEventListener("click", beginEdit);
      textSpan.addEventListener("dblclick", beginEdit);

      saveButton.addEventListener("click", commitEdit);
      cancelButton.addEventListener("click", cancelEdit);

      editInput.addEventListener("keydown", (event) => {
        if (event.key === "Enter") {
          event.preventDefault();
          commitEdit();
        } else if (event.key === "Escape") {
          event.preventDefault();
          cancelEdit();
        }
      });

      deleteButton.addEventListener("click", async () => {
        const snapshot = { text: task.text, completed: task.completed };
        item.classList.add("is-removing");
        try {
          setError(null);
          await new Promise((resolve) => setTimeout(resolve, REDUCED_MOTION() ? 0 : 180));
          await api.deleteTodo(task.id);
          await refreshTodos();
          pendingUndoTask = snapshot;
          showToast(`Deleted "${snapshot.text}"`, {
            actionLabel: "Undo",
            duration: 5000,
            onAction: async () => {
              if (!pendingUndoTask) return;
              const toRestore = pendingUndoTask;
              pendingUndoTask = null;
              try {
                const created = await api.createTodo(toRestore.text);
                newlyCreatedId = created?.todo?.id ?? null;
                if (toRestore.completed && created?.todo?.id) {
                  await api.updateTodo(created.todo.id, { completed: true });
                }
                await refreshTodos();
                showToast("Task restored", { duration: 2200 });
              } catch (err) {
                setError(err.message);
              }
            },
          });
        } catch (err) {
          item.classList.remove("is-removing");
          setError(err.message);
        }
      });

      todoList.append(fragment);
    });

    playFlipAnimations(prevRects);
    justCompletedId = null;
    newlyCreatedId = null;
    hasRenderedOnce = true;
  }

  updateSummary();
  updateEmptyState();
}

async function refreshTodos({ animateEnter = false } = {}) {
  isLoading = true;
  if (isInitialLoad) {
    updateEmptyState();
  }

  try {
    const data = await api.listTodos({ status: activeFilter, q: searchTerm });
    tasks = data.todos;
    meta = data.meta;
    setError(null);
  } catch (err) {
    setError(err.message);
  } finally {
    const firstLoad = isInitialLoad;
    isLoading = false;
    isInitialLoad = false;
    render({ animateEnter: animateEnter || firstLoad });
  }
}

async function setFilter(nextFilter) {
  if (nextFilter === activeFilter) return;
  activeFilter = nextFilter;
  syncFilterButtons();
  updateViewHeader({ animate: true });
  await refreshTodos({ animateEnter: true });
}

todoForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  const text = todoInput.value.trim();
  if (!text) return;

  addButton.disabled = true;
  try {
    setError(null);
    const created = await api.createTodo(text);
    newlyCreatedId = created?.todo?.id ?? null;
    todoInput.value = "";
    updateCharCounter();
    await refreshTodos();
    todoInput.focus();
  } catch (err) {
    setError(err.message);
    updateCharCounter();
  }
});

todoInput.addEventListener("input", updateCharCounter);

// Subtle pointer-tracked radial sheen on composer
composer.addEventListener("pointermove", (event) => {
  const rect = composer.getBoundingClientRect();
  composer.style.setProperty("--mx", `${event.clientX - rect.left}px`);
  composer.style.setProperty("--my", `${event.clientY - rect.top}px`);
});

quickAddButton.addEventListener("click", () => {
  todoInput.scrollIntoView({ behavior: REDUCED_MOTION() ? "auto" : "smooth", block: "center" });
  todoInput.focus();
});

[...toolbarFilterButtons, ...navFilterButtons].forEach((button) => {
  button.addEventListener("click", () => setFilter(button.dataset.filter));
});

searchInput.addEventListener("input", () => {
  const raw = searchInput.value;
  clearSearchButton.hidden = raw.length === 0;
  searchTerm = raw.trim().toLowerCase();
  clearTimeout(searchDebounceId);
  searchDebounceId = setTimeout(() => {
    refreshTodos({ animateEnter: true });
  }, 150);
});

clearSearchButton.addEventListener("click", () => {
  searchInput.value = "";
  searchTerm = "";
  clearSearchButton.hidden = true;
  refreshTodos({ animateEnter: true });
  searchInput.focus();
});

sortSelect.addEventListener("change", () => {
  sortMode = sortSelect.value;
  render();
});

clearCompletedButton.addEventListener("click", async () => {
  try {
    setError(null);
    const result = await api.clearCompleted();
    await refreshTodos();
    const count = result?.deletedCount ?? 0;
    showToast(`Cleared ${count} completed ${count === 1 ? "task" : "tasks"}`, {
      duration: 2800,
    });
  } catch (err) {
    setError(err.message);
  }
});

retryButton.addEventListener("click", () => {
  refreshTodos({ animateEnter: true });
});

themeToggle.addEventListener("click", toggleThemeWithTransition);

window.addEventListener("resize", () => {
  positionIndicators({ instant: true });
});

document.addEventListener("keydown", (event) => {
  const target = event.target;
  const isTyping =
    target instanceof HTMLElement &&
    (target.tagName === "INPUT" ||
      target.tagName === "TEXTAREA" ||
      target.tagName === "SELECT" ||
      target.isContentEditable);

  if (isTyping || event.metaKey || event.ctrlKey || event.altKey) return;

  if (event.key === "/") {
    event.preventDefault();
    searchInput.focus();
  } else if (event.key.toLowerCase() === "n") {
    event.preventDefault();
    todoInput.focus();
  }
});

// Initialize date, theme toggle label, progress ring, sliding indicators, and counter
const today = new Intl.DateTimeFormat(undefined, {
  weekday: "long",
  month: "long",
  day: "numeric",
}).format(new Date());
dateLabel.textContent = today;
progressArc.style.strokeDasharray = String(RING_CIRCUMFERENCE);
progressArc.style.strokeDashoffset = String(RING_CIRCUMFERENCE);
applyTheme(document.documentElement.dataset.theme);
updateCharCounter();
syncFilterButtons({ instant: true });
if (document.fonts && document.fonts.ready) {
  document.fonts.ready.then(() => positionIndicators({ instant: true }));
}
updateViewHeader();
refreshTodos({ animateEnter: true });
