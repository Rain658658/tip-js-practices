import { ApiError } from './errors.js';

export function parsePositiveId(raw) {
  if (typeof raw !== 'string' || !/^[1-9]\d*$/.test(raw)) {
    return null;
  }
  const value = Number(raw);
  if (!Number.isSafeInteger(value)) {
    return null;
  }
  return value;
}

export function parseFilters(searchParams) {
  const allowedNames = new Set(['completed', 'priority', 'categoryId', 'q']);

  for (const name of searchParams.keys()) {
    if (!allowedNames.has(name)) {
      throw new ApiError(400, 'INVALID_QUERY', `Неизвестный параметр запроса: ${name}.`);
    }
    if (searchParams.getAll(name).length > 1) {
      throw new ApiError(400, 'INVALID_QUERY', `Параметр ${name} не должен повторяться.`);
    }
  }

  const filters = {
    completed: null,
    priority: null,
    categoryId: null,
    q: ''
  };

  const completedRaw = searchParams.get('completed');
  if (completedRaw !== null) {
    if (completedRaw === 'true') filters.completed = true;
    else if (completedRaw === 'false') filters.completed = false;
    else throw new ApiError(400, 'INVALID_QUERY', 'Параметр completed должен быть true или false.');
  }

  const priorityRaw = searchParams.get('priority');
  if (priorityRaw !== null) {
    if (['low', 'medium', 'high'].includes(priorityRaw)) filters.priority = priorityRaw;
    else throw new ApiError(400, 'INVALID_QUERY', 'Параметр priority должен быть low, medium или high.');
  }

  const categoryIdRaw = searchParams.get('categoryId');
  if (categoryIdRaw !== null) {
    const parsed = parsePositiveId(categoryIdRaw);
    if (parsed === null) {
      throw new ApiError(400, 'INVALID_QUERY', 'Параметр categoryId должен быть положительным целым числом.');
    }
    filters.categoryId = parsed;
  }

  const qRaw = searchParams.get('q');
  if (qRaw !== null) {
    const trimmed = qRaw.trim();
    if (trimmed.length > 100) {
      throw new ApiError(400, 'INVALID_QUERY', 'Параметр q не должен превышать 100 символов.');
    }
    filters.q = trimmed;
  }

  return filters;
}