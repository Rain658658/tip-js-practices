export function validateTaskDraft(draft, categories) {
  const errors = {};
  let title = "";
  let priority = "";
  let categoryId = null;

  if (typeof draft.title !== "string" || draft.title.trim().length === 0 || draft.title.trim().length > 100) {
    errors.title = "Название должно быть от 1 до 100 символов.";
  } else {
    title = draft.title.trim();
  }

  if (!["low", "medium", "high"].includes(draft.priority)) {
    errors.priority = "Некорректный приоритет.";
  } else {
    priority = draft.priority;
  }

  const parsedCatId = Number(draft.categoryId);
  if (!Number.isSafeInteger(parsedCatId) || !categories.some(c => c.id === parsedCatId)) {
    errors.categoryId = "Выберите существующую категорию.";
  } else {
    categoryId = parsedCatId;
  }

  const valid = Object.keys(errors).length === 0;
  return {
    valid,
    value: valid ? { title, priority, categoryId } : null,
    errors
  };
}

export function selectTasks(tasks, filters) {
  let result = tasks;

  if (filters.q && filters.q.trim()) {
    const query = filters.q.trim().toLowerCase();
    result = result.filter(t => t.title.toLowerCase().includes(query));
  }

  if (filters.completed === 'true') {
    result = result.filter(t => t.completed === true);
  } else if (filters.completed === 'false') {
    result = result.filter(t => t.completed === false);
  }

  if (filters.priority) {
    result = result.filter(t => t.priority === filters.priority);
  }

  if (filters.categoryId) {
    result = result.filter(t => t.categoryId === Number(filters.categoryId));
  }

  return result;
}

export function getTaskStats(tasks) {
  const total = tasks.length;
  const completed = tasks.filter(t => t.completed).length;
  return { total, completed, active: total - completed };
}

export function addTask(tasks, value, id) {
  if (!Number.isSafeInteger(id) || id <= 0 || tasks.some(t => t.id === id)) {
    throw new Error("Некорректный или занятый id");
  }
  return [...tasks, { ...value, id, completed: false }];
}

export function updateTask(tasks, id, value) {
  if (!tasks.some(t => t.id === id)) return tasks;
  return tasks.map(t =>
    t.id === id ? { ...t, title: value.title, priority: value.priority, categoryId: value.categoryId } : t
  );
}

export function toggleTask(tasks, id) {
  if (!tasks.some(t => t.id === id)) return tasks;
  return tasks.map(t => t.id === id ? { ...t, completed: !t.completed } : t);
}

export function removeTask(tasks, id) {
  return tasks.filter(t => t.id !== id);
}