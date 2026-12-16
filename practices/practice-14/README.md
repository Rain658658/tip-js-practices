# Практическая работа № 14 — отчёт

**Тема:** Подготовка релиза и итоговая демонстрация приложения

- ФИО: Рассудов Егор Алексеевич
- Группа: ЭФБО-06-25
- Вариант: 6
- ОС: Windows 11
- Node.js / npm: v24.18.0 11.16.0

## Итоговый результат

Подготовлен релиз **1.0.0** приложения Task API (`tip-practice-14@1.0.0`, тег `v1.0.0`). Релиз поддерживает полный CRUD задач и чтение категорий через Express 5 и PostgreSQL, валидацию входных данных, единый JSON-конверт ошибок, фильтрацию (`completed`, `priority`, `categoryId`, `q`), health endpoints `/health/live` и `/health/ready`, структурированные JSON-логи с `X-Request-Id`, скрытие секретов, корректное завершение по `SIGINT`/`SIGTERM`, контейнерный запуск API + PostgreSQL через Docker Compose и CI-проверку в GitHub Actions.

## Состав релиза

| Компонент  | Версия или образ        | Назначение          |
| ---------- | ----------------------- | ------------------- |
| Node.js    | v24.18.0                | API runtime         |
| PostgreSQL | 18.4 (локально) / postgres:17-alpine (Compose) | постоянное хранение |
| Приложение | 1.0.0 (тег `v1.0.0`, образ `tip-pr14:1.0.0`) | итоговая версия |

- Коммит релиза: `Prepare final release` (ветка `main`).
- Аннотированный тег: `v1.0.0` (`Final course release 1.0.0`).
- Версия согласована в `package.json`, `RELEASE_VERSION`, `CHANGELOG.md` и Git-теге.

## Конфигурация и секреты

Переменные окружения (значения секретов не публикуются):

| Переменная | Назначение | По умолчанию / ограничение |
|---|---|---|
| `API_HOST` | адрес HTTP-сервера | `127.0.0.1`; непустая строка без пробелов, ≤255 символов |
| `API_PORT` | порт HTTP | `5505`; целое 1024–65535 |
| `DATABASE_URL` | строка подключения PostgreSQL | обязательна; в Git и отчёт не попадает |
| `ENABLE_DEBUG_RESET` | включает `POST /api/debug/reset` | `false`; только `true`/`false` |
| `NODE_ENV` | среда запуска | `development`; `development`, `test`, `production` |
| `LOG_LEVEL` | минимальный уровень логов | `info`; `debug`, `info`, `warn`, `error` |
| `RELEASE_VERSION` | версия релиза | `0.0.0-local`; 1–64 символа `A-Za-z0-9._-` |
| `POSTGRES_DB` | имя БД в Compose | `tip_tasks` |
| `POSTGRES_USER` | роль БД в Compose | `tip_app` |
| `POSTGRES_PASSWORD` | пароль роли в Compose | обязательна в локальном `.env` |
| `SMOKE_BASE_URL` | URL для `npm run smoke` | `http://127.0.0.1:5505` |

Отличия `development` и `production`:
- В `development` разрешён `ENABLE_DEBUG_RESET=true` (учебный сброс данных), API слушает `127.0.0.1`.
- В `production` при `NODE_ENV=production` и `ENABLE_DEBUG_RESET=true` запуск отклоняется с ошибкой конфигурации; в Compose API слушает `0.0.0.0:5505`, `ENABLE_DEBUG_RESET=false`, логи структурированные JSON.
- `.env.example` содержит только имена и форму значений; `.env` исключён из Git (`.gitignore`), пароль и полный `DATABASE_URL` не выводятся в логи, ответы API и отчёт. В CI используется отдельный одноразовый пароль только для service-контейнера PostgreSQL.

## Наблюдаемость и жизненный цикл

- liveness: `GET /health/live` → `200 {"status":"ok"}`, не обращается к PostgreSQL.
- readiness: `GET /health/ready` → вызывает `store.ping()`; при успехе `200 {"status":"ready","version":"1.0.0"}`, при отказе БД `503 {"status":"not_ready","version":"1.0.0"}` без SQLSTATE, адреса, пользователя, пароля и текста драйвера.
- request id: middleware `requestLogger` создаёт `X-Request-Id` через `randomUUID()`, возвращает его в заголовке ответа и записывает в JSON-событие `http_request` вместе с `method`, `path` (без query string), `status`, `durationMs`.
- уровни логов и редактирование секретов: уровни `debug < info < warn < error`, события ниже настроенного не пишутся; ключи `password`, `authorization`, `cookie`, `connectionString` (в любом регистре, включая вложенные объекты и массивы) заменяются на `[REDACTED]`; тело запроса и полный объект ошибки не логируются.
- SIGINT / SIGTERM: `createShutdown({ server, pool, logger, timeoutMs, getActiveRequests })` идемпотентен (повторный вызов возвращает тот же Promise), останавливает приём новых подключений, дожидается завершения активных запросов и обнуления счётчика (вариант 6) в пределах `timeoutMs=10000`, закрывает пул PostgreSQL, пишет итоговое событие `shutdown` (`phase: complete` / `failed`); `process.exit()` внутри модуля не вызывается, `process.exitCode` выставляет `src/server.js`.

## Контейнеризация

```bash
docker compose config
docker compose up --build -d
docker compose ps
npm run smoke
docker compose logs --tail=50 api
docker compose down