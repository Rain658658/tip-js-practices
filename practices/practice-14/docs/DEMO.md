# Сценарий итоговой демонстрации

## Паспорт

- Коммит: `Prepare final release`
- Тег: `v1.0.0`
- Версия: `1.0.0`
- Время полного запуска: 8–10 минут (подготовка Docker-образа выполняется заранее)

## План показа

| Время | Действие | Проверяемое свойство | Ожидаемый результат |
| ----: | -------- | -------------------- | ------------------- |
| 0:00–1:00 | `git status --short`, `git log -1 --oneline`, `git tag -n`, показать схему `README.md` | Чистое дерево, версия и тег соответствуют релизу | Дерево чистое, последний коммит `Prepare final release`, тег `v1.0.0`, версия `1.0.0` |
| 1:00–2:00 | `docker compose ps`, `curl -i /health/live`, `curl -i /health/ready`, `npm run smoke` | Воспроизводимый контейнерный запуск API + PostgreSQL | Оба сервиса `Up`/`healthy`, `live` — 200 `status:ok`, `ready` — 200 `status:ready, version:1.0.0`, smoke пройден |
| 2:00–4:00 | Через curl/клиент: `GET /api/tasks`, `POST /api/tasks`, `PATCH /api/tasks/:id`, `GET /api/tasks?completed=false&priority=high&categoryId=2` | CRUD, валидация, фильтры и контракт JSON | POST — 201 и `Location`; PATCH меняет только переданные поля; фильтр возвращает ожидаемые id; ошибки в едином JSON-конверте |
| 4:00–5:00 | Отправить `POST /api/tasks` с `categoryId: 999` и неверным JSON/пустым телом | Безопасная ошибка без утечки деталей БД и внутренних путей | `400 VALIDATION_ERROR`/`INVALID_JSON`, в ответе нет SQLSTATE, текста драйвера и stack trace |
| 5:00–6:00 | `docker compose restart api`, повторный `GET /api/tasks/:id` созданной задачи | Постоянство данных в PostgreSQL volume | Созданная запись сохранилась с тем же id и значениями |
| 6:00–7:00 | Показать заголовок `X-Request-Id` в ответе и JSON-запись `http_request` в `docker compose logs --tail=20 api` | Наблюдаемость и безопасность логов | В логе одно событие JSON с `requestId`, `method`, `path` без query string, `status`, `durationMs`; секреты `[REDACTED]` |
| 7:00–8:00 | `npm run quality`, показать зелёный job `Quality` в GitHub Actions | Единый quality gate и CI | Локально: format/lint/markers/coverage — exit 0, тесты pass; CI зелёный, образ собран |
| 8:00–9:00 | Показать тест варианта 6 и остановку по `SIGINT` (`docker compose stop api` / `docker compose logs`) | Реализация варианта и корректное завершение | Тест варианта 6 pass; в логах событие `shutdown` с завершением, счётчик активных запросов учтён |

Во время показа не выполняются впервые команды, удаляющие volume (`docker compose down -v`), не открывается содержимое `.env` и не выводятся пароли/полный `DATABASE_URL`.

## Запасной сценарий

Если сеть/реестр образов недоступны или Docker-сборка занимает слишком много времени:

1. Показать заранее сохранённую ссылку на зелёный запуск GitHub Actions (job `Quality`).
2. Показать сохранённый короткий вывод `npm test`, `npm run quality`, `npm run test:db` и `npm run smoke`.
3. Продолжить живой показ локальным запуском: `npm start` + `curl` на `/health/live`, `/health/ready`, `/api/tasks` и CRUD-сценарий (PostgreSQL локально на `127.0.0.1:5432`).
4. Для демонстрации завершения — `Ctrl+C` по локальному процессу API и показать событие `shutdown` в JSON-логе.