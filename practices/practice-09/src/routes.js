import { Router } from 'express';
import { ApiError } from './errors.js';
import { parsePositiveId, parseFilters } from './validation.js';

export function createRouter(store) {
  const router = Router({ caseSensitive: true });

  router.get('/health', (req, res) => {
    res.json({ data: { status: 'ok' } });
  });

  router.get('/categories', (req, res) => {
    const data = store.listCategories();
    res.json({ data, meta: { total: data.length } });
  });

  router.get('/tasks', (req, res) => {
    const url = new URL(req.originalUrl, 'http://localhost');
    const filters = parseFilters(url.searchParams);
    const data = store.listTasks(filters);
    res.json({ data, meta: { total: data.length, filters } });
  });

  router.get('/tasks/:id', (req, res) => {
    const id = parsePositiveId(req.params.id);
    if (id === null) throw new ApiError(400, 'INVALID_ID', 'Неверный формат id.');
    const task = store.getTask(id);
    if (!task) throw new ApiError(404, 'TASK_NOT_FOUND', 'Задача не найдена.', { id });
    res.json({ data: task });
  });

  router.post('/tasks', (req, res) => {
    const { title, priority, categoryId } = req.body || {};
    const errors = {};

    if (typeof title !== 'string' || title.trim().length === 0) {
      errors.title = 'Название обязательно и не может состоять из пробелов.';
    }

    if (!['low', 'medium', 'high'].includes(priority)) {
      errors.priority = 'Приоритет должен быть low, medium или high.';
    }

    if (!Number.isSafeInteger(categoryId) || categoryId <= 0) {
      errors.categoryId = 'categoryId должен быть положительным целым числом.';
    }

    if (Object.keys(errors).length > 0) {
      throw new ApiError(400, 'VALIDATION_ERROR', 'Данные задачи не прошли проверку.', errors);
    }

    const task = store.addTask({ title, priority, categoryId });
    res.status(201).json({ data: task });
  });

  const knownPaths = ['/health', '/categories', '/tasks', '/tasks/:id'];
  for (const path of knownPaths) {
    router.all(path, (req, res) => {
      res.set('Allow', 'GET, HEAD, OPTIONS, POST');
      throw new ApiError(405, 'METHOD_NOT_ALLOWED', 'Метод не поддерживается.');
    });
  }

  return router;
}