import assert from 'node:assert/strict';
import test from 'node:test';
import { createApp } from '../../src/app.js';
import { createFakeStore } from '../support/fake-store.js';
import { request, startServer } from '../support/http.js';

async function withApi(options, run) {
  const running = await startServer(createApp(options));
  try {
    await run(running.origin);
  } finally {
    await running.close();
  }
}

function json(value, method = 'POST') {
  return {
    method,
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(value),
  };
}

test('health подтверждает БД и не раскрывает Express', async () => {
  await withApi({ store: createFakeStore() }, async (origin) => {
    const { response, body } = await request(origin, '/api/health');
    assert.equal(response.status, 200);
    assert.deepEqual(body, { data: { status: 'ok', database: 'connected' } });
    assert.equal(response.headers.get('x-powered-by'), null);
    assert.equal(response.headers.get('cache-control'), 'no-store');
  });
});

test('GET списка применяет четыре фильтра', async () => {
  await withApi({ store: createFakeStore() }, async (origin) => {
    const answer = await request(
      origin,
      '/api/tasks?completed=false&priority=high&categoryId=2&q=%D0%BC%D0%BE%D0%B4%D0%B5%D0%BB%D1%8C',
    );
    assert.equal(answer.response.status, 200);
    assert.deepEqual(
      answer.body.data.map((task) => task.id),
      [4],
    );
    assert.equal(answer.body.meta.total, 1);
  });
});

test('GET по id различает неверный, отсутствующий и существующий id', async () => {
  await withApi({ store: createFakeStore() }, async (origin) => {
    assert.equal((await request(origin, '/api/tasks/0')).response.status, 400);
    assert.equal((await request(origin, '/api/tasks/999')).response.status, 404);
    const found = await request(origin, '/api/tasks/4');
    assert.equal(found.response.status, 200);
    assert.equal(found.body.data.title, 'Подготовить модель задач');
  });
});

test('POST → PATCH → DELETE сохраняет контракт', async () => {
  await withApi({ store: createFakeStore() }, async (origin) => {
    const created = await request(
      origin,
      '/api/tasks',
      json({ title: '  Проверить тесты  ', priority: 'high', categoryId: 2 }),
    );
    assert.equal(created.response.status, 201);
    assert.equal(created.body.data.title, 'Проверить тесты');
    assert.equal(created.response.headers.get('location'), `/api/tasks/${created.body.data.id}`);

    const updated = await request(
      origin,
      `/api/tasks/${created.body.data.id}`,
      json({ completed: true }, 'PATCH'),
    );
    assert.equal(updated.response.status, 200);
    assert.equal(updated.body.data.completed, true);
    assert.equal(updated.body.data.title, 'Проверить тесты');

    const deleted = await request(origin, `/api/tasks/${created.body.data.id}`, {
      method: 'DELETE',
    });
    assert.equal(deleted.response.status, 204);
    assert.equal(deleted.body, null);
  });
});

test('debug reset доступен только при явном включении', async () => {
  await withApi({ store: createFakeStore() }, async (origin) => {
    assert.equal(
      (await request(origin, '/api/debug/reset', { method: 'POST' })).response.status,
      404,
    );
  });
  await withApi({ store: createFakeStore(), enableDebugReset: true }, async (origin) => {
    const answer = await request(origin, '/api/debug/reset', { method: 'POST' });
    assert.equal(answer.response.status, 200);
    assert.deepEqual(answer.body, { data: { reset: true, total: 3 } });
  });
});

// --- завершённые TODO (5 тестов) ---

test('POST отклоняет неверный media type, пустое тело и сломанный JSON', async () => {
  await withApi({ store: createFakeStore() }, async (origin) => {
    const wrongType = await request(origin, '/api/tasks', {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain' },
      body: JSON.stringify({ title: 'X', priority: 'low', categoryId: 1 }),
    });
    assert.equal(wrongType.response.status, 415);
    assert.equal(wrongType.body.error.code, 'UNSUPPORTED_MEDIA_TYPE');

    const empty = await request(origin, '/api/tasks', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: '',
    });
    assert.equal(empty.response.status, 400);
    assert.equal(empty.body.error.code, 'INVALID_JSON');

    const broken = await request(origin, '/api/tasks', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: '{',
    });
    assert.equal(broken.response.status, 400);
    assert.equal(broken.body.error.code, 'INVALID_JSON');
  });
});

test('валидация отклоняет неизвестное поле и несуществующую категорию без частичного изменения', async () => {
  await withApi({ store: createFakeStore() }, async (origin) => {
    const before = await request(origin, '/api/tasks/4');
    const unknown = await request(
      origin,
      '/api/tasks/4',
      json({ title: 'X', role: 'admin' }, 'PATCH'),
    );
    assert.equal(unknown.response.status, 400);
    assert.equal(unknown.body.error.code, 'VALIDATION_ERROR');
    assert.ok(Object.hasOwn(unknown.body.error.details, 'role'));

    const badCategory = await request(
      origin,
      '/api/tasks/4',
      json({ title: 'Y', categoryId: 999 }, 'PATCH'),
    );
    assert.equal(badCategory.response.status, 400);
    assert.equal(badCategory.body.error.code, 'VALIDATION_ERROR');
    assert.ok(Object.hasOwn(badCategory.body.error.details, 'categoryId'));

    const after = await request(origin, '/api/tasks/4');
    assert.deepEqual(after.body.data, before.body.data);
  });
});

test('405 с Allow и OPTIONS с CORS', async () => {
  await withApi({ store: createFakeStore() }, async (origin) => {
    const put = await request(origin, '/api/tasks/4', { method: 'PUT' });
    assert.equal(put.response.status, 405);
    assert.equal(put.body.error.code, 'METHOD_NOT_ALLOWED');
    assert.equal(put.response.headers.get('allow'), 'GET, HEAD, PATCH, DELETE, OPTIONS');

    const options = await request(origin, '/api/tasks/4', {
      method: 'OPTIONS',
      headers: {
        Origin: 'http://127.0.0.1:5173',
        'Access-Control-Request-Method': 'PATCH',
        'Access-Control-Request-Headers': 'content-type',
      },
    });
    assert.equal(options.response.status, 204);
    assert.equal(options.response.headers.get('access-control-allow-origin'), '*');
    assert.match(options.response.headers.get('access-control-allow-methods'), /PATCH/);
    assert.match(options.response.headers.get('access-control-allow-headers'), /Content-Type/);
  });
});

test('безопасное отображение SQLSTATE 23503 и 08006', async () => {
  const base = createFakeStore();
  await withApi(
    {
      store: {
        ...base,
        async createTask() {
          throw Object.assign(new Error('database detail'), { code: '23503' });
        },
      },
    },
    async (origin) => {
      const answer = await request(
        origin,
        '/api/tasks',
        json({ title: 'X', priority: 'low', categoryId: 1 }),
      );
      assert.equal(answer.response.status, 400);
      assert.equal(answer.body.error.code, 'VALIDATION_ERROR');
      const text = JSON.stringify(answer.body);
      assert.ok(!text.includes('database detail'), 'текст драйвера не должен утекать');
      assert.ok(!text.includes('23503'), 'SQLSTATE не должен утекать');
    },
  );

  await withApi(
    {
      store: {
        ...base,
        async ping() {
          throw Object.assign(new Error('connect failed'), { code: '08006' });
        },
      },
    },
    async (origin) => {
      const answer = await request(origin, '/api/health');
      assert.equal(answer.response.status, 503);
      assert.equal(answer.body.error.code, 'DATABASE_UNAVAILABLE');
      const text = JSON.stringify(answer.body);
      assert.ok(!text.includes('connect failed'));
      assert.ok(!text.includes('08006'));
    },
  );
});

test('удаление записи между requireTask и UPDATE даёт 404', async () => {
  const base = createFakeStore();
  const racingStore = {
    ...base,
    async updateTask() {
      return null;
    },
  };
  await withApi({ store: racingStore }, async (origin) => {
    const answer = await request(origin, '/api/tasks/4', json({ title: 'Новое' }, 'PATCH'));
    assert.equal(answer.response.status, 404);
    assert.equal(answer.body.error.code, 'TASK_NOT_FOUND');
    assert.deepEqual(answer.body.error.details, { id: 4 });
  });
});

// --- вариант 6: один тест ---

test('вариант 6: валидное тело проходит, пустое и сломанное отклоняются как INVALID_JSON', async () => {
  await withApi({ store: createFakeStore() }, async (origin) => {
    // Валидный POST проходит — иначе звено parse в jsonBody сломано.
    const ok = await request(
      origin,
      '/api/tasks',
      json({ title: 'Вариант 6', priority: 'low', categoryId: 1 }),
    );
    assert.equal(ok.response.status, 201);

    // Пустое тело не доходит до валидатора и отклоняется как INVALID_JSON.
    const empty = await request(origin, '/api/tasks', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: '',
    });
    assert.equal(empty.response.status, 400);
    assert.equal(empty.body.error.code, 'INVALID_JSON');
    assert.equal(empty.body.error.details, undefined);

    // Сломанный JSON не превращается в HTML/500 — это 400 INVALID_JSON в JSON-конверте.
    const broken = await request(origin, '/api/tasks', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: '{"title":',
    });
    assert.equal(broken.response.status, 400);
    assert.match(broken.response.headers.get('content-type'), /^application\/json/);
    assert.equal(broken.body.error.code, 'INVALID_JSON');
  });
});
