import { ApiError } from './errors.js';

export const taskColumns = `
  id,
  title,
  completed,
  priority,
  category_id AS "categoryId"`;

// В LIKE/ILIKE символы %, _ и \ имеют специальный смысл. API ПР10 выполнял
// буквальный поиск подстроки, поэтому перед добавлением % их нужно экранировать.
export function escapeLikePattern(value) {
  return value.replace(/[\\%_]/g, '\\$&');
}

export function buildListTasksQuery(filters) {
  const values = [];
  const conditions = [];

  if (filters.completed !== null && filters.completed !== undefined) {
    values.push(filters.completed);
    conditions.push(`completed = $${values.length}`);
  }
  if (filters.priority !== null && filters.priority !== undefined) {
    values.push(filters.priority);
    conditions.push(`priority = $${values.length}`);
  }
  if (filters.categoryId !== null && filters.categoryId !== undefined) {
    values.push(filters.categoryId);
    conditions.push(`category_id = $${values.length}`);
  }
  if (filters.q) {
    values.push(`%${escapeLikePattern(filters.q)}%`);
    conditions.push(`title ILIKE $${values.length} ESCAPE '\\'`);
  }

  const where = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
  return {
    text: `SELECT ${taskColumns} FROM public.tasks ${where} ORDER BY id`,
    values,
  };
}

const UPDATE_FIELDS = [
  ['title', 'title'],
  ['completed', 'completed'],
  ['priority', 'priority'],
  ['categoryId', 'category_id'],
];

export function buildUpdateTaskQuery(id, changes) {
  const keys = Object.keys(changes);
  if (keys.length === 0) {
    throw new ApiError(400, 'VALIDATION_ERROR', 'Нужно передать хотя бы одно изменяемое поле.');
  }
  const allowed = new Set(UPDATE_FIELDS.map(([key]) => key));
  const unknown = keys.filter(key => !allowed.has(key));
  if (unknown.length > 0) {
    throw new ApiError(400, 'VALIDATION_ERROR', `Неизвестные поля: ${unknown.join(', ')}.`);
  }

  const values = [];
  const sets = [];
  for (const [jsonKey, sqlColumn] of UPDATE_FIELDS) {
    if (Object.hasOwn(changes, jsonKey)) {
      values.push(changes[jsonKey]);
      sets.push(`${sqlColumn} = $${values.length}`);
    }
  }
  values.push(id);
  return {
    text: `UPDATE public.tasks SET ${sets.join(', ')} WHERE id = $${values.length} RETURNING ${taskColumns}`,
    values,
  };
}