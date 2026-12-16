# Практическая работа № 13 — отчёт

**Тема:** Автоматизированное тестирование и проверка качества

- ФИО: Рассудов Егор Алексеевич
- Группа: ЭФБО-06-25
- Вариант: 6
- ОС: Windows 11
- Node.js / npm: v24.18.0 11.16.0

## Цель и результат

Цель работы — спроектировать воспроизводимый набор модульных, HTTP-интеграционных и DB-тестов на основе карты рисков, настроить единый quality gate (Prettier + ESLint + запрет отключённых тестов + покрытие) и подтвердить работу приложения на отдельной учебной базе PostgreSQL.

Фактически выполнено:
- завершены все 17 предоставленных `test.todo` в unit- и integration-тестах;
- добавлен отдельный тест индивидуального варианта 6;
- локальный набор составляет **42 теста** (31 unit + 11 HTTP integration), все проходят без `fail`, `todo` и `skip`;
- DB-тест выполняется отдельно (`npm run test:db`) на учебной базе `tip_tasks_test` и также проходит (1/1);
- настроены и проходят `format:check`, `lint`, `check:markers`, `test:coverage` и общий `npm run quality`.

## Карта рисков

| Риск | Уровень теста | Сценарий | Результат |
|---|---|---|---|
| Некорректная конфигурация окружения (пустой `DATABASE_URL`, порт вне 1024–65535, небулево `ENABLE_DEBUG_RESET`) | unit (`config.test.js`) | `readConfig` с полным, минимальным и некорректным env | Пройдено |
| SQL-инъекция или изменение смысла поиска через `%`, `_`, `\` | unit (`query-builders.test.js`) | `escapeLikePattern`, проверка `ILIKE $n ESCAPE '\'`, отсутствие `q` в `text` | Пройдено |
| Потеря поля при `PATCH completed: false` (truthy-ошибка) | unit (`validation.test.js`, `query-builders.test.js`) | `validateTaskInput` и `buildUpdateTaskQuery` с `{ completed: false }` | Пройдено |
| Отказ валидации с частичным изменением данных или неизвестными полями | unit (`validation.test.js`), HTTP (`api.test.js`) | не-объект, обязательные поля POST, пустой PATCH, неизвестное поле, несуществующая категория | Пройдено |
| Утечка подключения или частичная запись при ошибке в `reset()` | unit (`store.test.js`) | scripted pool с ошибкой на 3-й команде: `ROLLBACK`, `release()` ровно 1 раз, проброс ошибки | Пройдено |
| Некорректный разбор тела: неверный Content-Type, пустое тело, сломанный JSON | HTTP integration (`api.test.js`) | 415 `UNSUPPORTED_MEDIA_TYPE`, 400 `INVALID_JSON` для пустого и сломанного JSON | Пройдено |
| Сломанный JSON превращается в HTML/500 либо пустое тело принимается (вариант 6) | HTTP integration (`api.test.js`) | `POST /api/tasks` с пустым телом и с `{"title":` → всегда JSON-конверт `400 INVALID_JSON` | Пройдено |
| Утечка SQLSTATE `23503` / `08006` и внутреннего текста драйвера БД | HTTP integration (`api.test.js`) | store бросает `Error('database detail')` с `code: '23503'` / `'08006'`; в ответе только безопасный код API | Пройдено |
| Гонка удаления между `requireTask` и `UPDATE` | HTTP integration (`api.test.js`) | `updateTask` возвращает `null` → `404 TASK_NOT_FOUND` | Пройдено |
| Отключённые или незавершённые тесты (`.only`, `.skip`, `.todo`) попадают в набор | quality gate (`check:markers`) | поиск запрещённых маркеров в `tests/**/*.js` | Пройдено |
| Ошибка на реальном драйвере PostgreSQL (типы, `RETURNING`, `category_id AS "categoryId"`) | DB integration (`postgres.test.js`) | полный CRUD на `tip_tasks_test`, восстановление seed в `finally`, закрытие pool | Пройдено |

## Реализованные тесты

| Файл | Число тестов | Назначение |
|---|---:|---|
| `tests/unit/config.test.js` | 5 | Проверка `readConfig`: значения по умолчанию, отсутствие/пробелы `DATABASE_URL`, границы `API_PORT`, булев `ENABLE_DEBUG_RESET` |
| `tests/unit/validation.test.js` | 11 | `parsePositiveId`, `parseFilters`, `validateTaskInput` (POST/PATCH, типы, границы, неизвестные поля, `completed: false`) |
| `tests/unit/query-builders.test.js` | 8 | `escapeLikePattern`, `buildListTasksQuery` (порядок `$1…$n`, отсутствие `q` в SQL-тексте), `buildUpdateTaskQuery` (`false`, пустой/неизвестный набор) |
| `tests/unit/store.test.js` | 7 | `createPostgresStore` на scripted pool: `ping`, категории, `getTask`, `createTask`, `updateTask`/`deleteTask`, `reset` COMMIT и ROLLBACK + `release()` |
| `tests/integration/api.test.js` | 11 | Настоящий Express на порту 0 + fake store: health, фильтры, GET по id, POST→PATCH→DELETE, debug reset, 415/400 `INVALID_JSON`, валидация PATCH, 405/Allow/CORS, SQLSTATE, гонка удаления, тест варианта 6 |
| `tests/database/postgres.test.js` | 1 | Полный CRUD на отдельной учебной базе PostgreSQL (`tip_tasks_test`), `reset` до и после, закрытие пула |
| **Итого локально** | **42** | 31 unit + 11 HTTP integration |
| **DB (отдельно)** | **1** | Запускается `npm run test:db` |

## Изоляция и тестовые двойники

- **`createFakeStore()` (`tests/support/fake-store.js`)** — детерминированное in-memory хранилище (3 категории, 3 задачи) с копированием через `structuredClone`. Позволяет проверять маршруты, middleware, статусы, заголовки и JSON-контракт без SQL и PostgreSQL.
- **`scriptedPool` (`tests/unit/store.test.js`)** — двойник пула, который записывает переданные `{ text, values }`, возвращает заранее заданные `rows`/`rowCount` и умеет бросать подготовленную ошибку. Проверяет оркестрацию и ветки `reset()` без сети.
- **HTTP helper (`tests/support/http.js`)** — запускает Express через `app.listen(0, '127.0.0.1')`: ОС сама выдаёт свободный порт, поэтому тесты не конфликтуют с портом 5505 и параллельными запусками. Сервер закрывается в `finally` (`running.close()`).
- **DB-тест** получает строку подключения из `DATABASE_URL` (через `--env-file-if-exists=.env`), использует отдельную базу `tip_tasks_test`, а в `finally` выполняет `store.reset()` и `pool.end()`, чтобы не оставить открытых клиентов и мусора.

## Покрытие

```bash
npm run test:coverage