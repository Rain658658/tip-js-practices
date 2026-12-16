import assert from 'node:assert/strict';
import test from 'node:test';
import { ApiError } from '../../src/errors.js';
import { validateTaskInput } from '../../src/task-validation.js';
import { parseFilters, parsePositiveId } from '../../src/validation.js';

const categories = new Set([1, 2, 3]);

test('parsePositiveId принимает диапазон integer PostgreSQL', () => {
  assert.equal(parsePositiveId('1'), 1);
  assert.equal(parsePositiveId('2147483647'), 2147483647);
});

test('parsePositiveId отклоняет неоднозначные и недопустимые значения', () => {
  for (const value of ['0', '-1', '+1', '01', '1.0', ' 1', '2147483648', 'abc']) {
    assert.equal(parsePositiveId(value), null, value);
  }
});

test('parseFilters разбирает полный набор фильтров', () => {
  const params = new URLSearchParams({
    completed: 'false',
    priority: 'high',
    categoryId: '2',
    q: '  ПРОВЕР  ',
  });
  assert.deepEqual(parseFilters(params), {
    completed: false,
    priority: 'high',
    categoryId: 2,
    q: 'ПРОВЕР',
  });
});

test('parseFilters возвращает нейтральные значения без query', () => {
  assert.deepEqual(parseFilters(new URLSearchParams()), {
    completed: null,
    priority: null,
    categoryId: null,
    q: '',
  });
});

test('parseFilters отклоняет неизвестный и повторённый параметр', () => {
  assert.throws(
    () => parseFilters(new URLSearchParams('page=1')),
    (error) => error instanceof ApiError && error.code === 'INVALID_QUERY',
  );
  assert.throws(
    () => parseFilters(new URLSearchParams('q=a&q=b')),
    (error) => error instanceof ApiError && error.code === 'INVALID_QUERY',
  );
});

test('validateTaskInput нормализует POST без изменения исходного объекта', () => {
  const source = { title: '  Новая задача  ', priority: 'medium', categoryId: 2 };
  const result = validateTaskInput(source, { categoryIds: categories });
  assert.deepEqual(result, { title: 'Новая задача', priority: 'medium', categoryId: 2 });
  assert.equal(source.title, '  Новая задача  ');
  assert.notEqual(result, source);
});

test('validateTaskInput сохраняет false при частичном обновлении', () => {
  assert.deepEqual(
    validateTaskInput({ completed: false }, { partial: true, categoryIds: categories }),
    { completed: false },
  );
});

test('validateTaskInput отклоняет не-объект, массив и null', () => {
  for (const value of [null, [], 'text', 1, true]) {
    assert.throws(
      () => validateTaskInput(value, { categoryIds: categories }),
      (error) => {
        assert.ok(error instanceof ApiError);
        assert.equal(error.code, 'VALIDATION_ERROR');
        // Стартовый валидатор для не-объекта не заполняет details.body.
        assert.ok(
          error.details === undefined || Object.hasOwn(error.details, 'body'),
          `details неожиданный: ${JSON.stringify(error.details)}`,
        );
        return true;
      },
      JSON.stringify(value),
    );
  }
});

test('validateTaskInput сообщает обязательные и неизвестные поля POST', () => {
  assert.throws(
    () => validateTaskInput({}, { categoryIds: categories }),
    (error) => {
      assert.equal(error.code, 'VALIDATION_ERROR');
      for (const key of ['title', 'priority', 'categoryId']) {
        assert.equal(error.details[key], 'Поле обязательно.', key);
      }
      return true;
    },
  );
  assert.throws(
    () =>
      validateTaskInput(
        { title: 'X', priority: 'high', categoryId: 2, extra: 1 },
        { categoryIds: categories },
      ),
    (error) => error.code === 'VALIDATION_ERROR' && Object.hasOwn(error.details, 'extra'),
  );
});

test('validateTaskInput отклоняет пустой PATCH и несуществующую категорию', () => {
  assert.throws(
    () => validateTaskInput({}, { partial: true, categoryIds: categories }),
    (error) => error.code === 'VALIDATION_ERROR' && Object.hasOwn(error.details, 'body'),
  );
  assert.throws(
    () => validateTaskInput({ categoryId: 999 }, { partial: true, categoryIds: categories }),
    (error) => error.code === 'VALIDATION_ERROR' && Object.hasOwn(error.details, 'categoryId'),
  );
});

test('validateTaskInput проверяет границы title, priority и тип completed', () => {
  const base = { priority: 'high', categoryId: 2 };
  for (const title of ['', '   ', 'я'.repeat(101), 42, null]) {
    assert.throws(
      () => validateTaskInput({ ...base, title }, { categoryIds: categories }),
      (error) => Object.hasOwn(error.details, 'title'),
      `title=${JSON.stringify(title).slice(0, 30)}`,
    );
  }
  for (const priority of ['urgent', 'HIGH', '', null]) {
    assert.throws(
      () => validateTaskInput({ title: 'X', categoryId: 2, priority }, { categoryIds: categories }),
      (error) => Object.hasOwn(error.details, 'priority'),
      `priority=${JSON.stringify(priority)}`,
    );
  }
  for (const completed of ['false', 0, null]) {
    assert.throws(
      () => validateTaskInput({ completed }, { partial: true, categoryIds: categories }),
      (error) => Object.hasOwn(error.details, 'completed'),
      `completed=${JSON.stringify(completed)}`,
    );
  }
  const ok = validateTaskInput(
    { title: ' ' + 'я'.repeat(100) + ' ', priority: 'high', categoryId: 2 },
    { categoryIds: categories },
  );
  assert.equal(ok.title.length, 100);
});
