# История изменений

# Changelog

## [1.0.0] — Final course release

### Добавлено
- Отдельные endpoints состояния: `GET /health/live` (без обращения к БД) и `GET /health/ready` (проверка `store.ping()`, возврат версии, 503 без утечки деталей БД).
- Структурированные JSON-логи: события `server_started`, `http_request`, `shutdown`, `startup_failed`; заголовок `X-Request-Id`; скрытие `password`, `authorization`, `cookie`, `connectionString` на всех уровнях вложенности; удаление query string из `path`.
- Корректное завершение по `SIGINT` и `SIGTERM` с ограничением времени (`createShutdown`), идемпотентность и освобождение пула PostgreSQL.
- Счётчик активных запросов и ожидание его обнуления при shutdown в пределах таймаута (индивидуальный вариант 6).
- Конфигурационные переменные `API_HOST`, `NODE_ENV`, `LOG_LEVEL`, `RELEASE_VERSION`; запрет `ENABLE_DEBUG_RESET=true` при `NODE_ENV=production`.
- Production `Dockerfile` (двухэтапная сборка, `npm ci --omit=dev`, пользователь `node`, healthcheck на liveness) и `.dockerignore`.
- `compose.yaml` с сервисами `db` (PostgreSQL 17 + healthcheck + init SQL) и `api`; сохранение данных в named volume.
- `tools/prepare-database.mjs`, `tools/smoke.mjs`, `tools/check-release-files.mjs`.
- GitHub Actions workflow `Quality`: PostgreSQL service, `npm ci`, `npm run release:check`, сборка образа.
- Документы релиза: `README.md`, `CHANGELOG.md`, `docs/OPERATIONS.md`, `docs/DEMO.md`.

### Изменено
- `src/config.js`: расширена валидация окружения, добавлены `host`, `environment`, `logLevel`, `releaseVersion`.
- `src/app.js`: подключены `requestLogger`, счётчик активных запросов, health router до `/api`.
- `src/server.js`: слушает `config.host` и `config.port`, использует `createLogger` и `createShutdown`, не выводит секреты.
- Тесты: завершены 14 релизных `test.todo`, добавлены тесты варианта 6; итоговый локальный набор не менее 56 выполненных тестов.

### Исправлено
- Устранено раскрытие внутренних деталей БД в ответах readiness и ошибках API.
- Исключена блокировка процесса при shutdown: таймаут и принудительное завершение с ошибкой.