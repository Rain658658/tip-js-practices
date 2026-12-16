import { ApiError } from './errors.js';

const PRIORITIES = new Set(['low', 'medium', 'high']);
const POST_FIELDS = ['title', 'priority', 'categoryId'];
const PATCH_FIELDS = ['title', 'priority', 'categoryId', 'completed'];

function isPlainObject(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

// partial=false: title, priority, categoryId обязательны; completed/id запрещены.
// partial=true: хотя бы одно из title, priority, categoryId, completed; id запрещён.
// Возвращает НОВЫЙ объект только с нормализованными переданными полями.
export function validateTaskInput(value, { partial = false, categoryIds } = {}) {
  const details = Object.create(null);

  if (!isPlainObject(value)) {
    details.body = 'Тело запроса должно быть JSON-объектом.';
    throw new ApiError(400, 'VALIDATION_ERROR', 'Данные не прошли проверку.', details);
  }

  const allowed = new Set(partial ? PATCH_FIELDS : POST_FIELDS);
  const keys = Object.keys(value);

  // Неизвестные и запрещённые имена полей — ошибка по каждому имени.
  for (const key of keys) {
    if (allowed.has(key)) continue;
    if (key === 'id') {
      details.id = 'Поле id назначается сервером и не может быть передано.';
    } else if (key === 'completed') {
      details.completed = 'Поле completed запрещено при создании задачи.';
    } else {
      details[key] = `Неизвестное поле: ${key}.`;
    }
  }

  const has = key => Object.hasOwn(value, key);
  const result = {};

  if (partial) {
    const present = PATCH_FIELDS.filter(has);
    if (present.length === 0 && keys.length === 0) {
      details.body = 'Нужно передать хотя бы одно поле для изменения.';
    }
  } else {
    for (const key of POST_FIELDS) {
      if (!has(key)) details[key] = 'Поле обязательно.';
    }
  }

  if (has('title')) {
    const title = value.title;
    if (typeof title !== 'string') {
      details.title = 'Название должно быть строкой.';
    } else {
      const trimmed = title.trim();
      if (trimmed.length < 1 || trimmed.length > 100) {
        details.title = 'Название должно содержать от 1 до 100 символов.';
      } else {
        result.title = trimmed;
      }
    }
  }

  if (has('priority')) {
    if (typeof value.priority !== 'string' || !PRIORITIES.has(value.priority)) {
      details.priority = 'Приоритет должен быть low, medium или high.';
    } else {
      result.priority = value.priority;
    }
  }

  if (has('categoryId')) {
    const id = value.categoryId;
    if (
      typeof id !== 'number' ||
      !Number.isSafeInteger(id) ||
      id <= 0 ||
      !categoryIds?.has(id)
    ) {
      details.categoryId = 'Неизвестная категория.';
    } else {
      result.categoryId = id;
    }
  }

  // completed допустим только в PATCH.
  if (partial && has('completed')) {
    if (typeof value.completed !== 'boolean') {
      details.completed = 'Поле completed должно быть boolean.';
    } else {
      result.completed = value.completed;
    }
  }

  if (Object.keys(details).length > 0) {
    throw new ApiError(400, 'VALIDATION_ERROR', 'Данные не прошли проверку.', details);
  }

  return result;
}