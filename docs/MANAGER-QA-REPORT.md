# QA кабинета приёмщика

## Команды и результаты

| Команда | Результат |
|---------|-----------|
| `npx tsc --noEmit` в `backend` | прошёл после `prisma generate` |
| `npx tsc --noEmit -p tsconfig.app.json` в `frontend` | прошёл |
| `npx vitest run src/lib/consultationFeedbackPayload.test.ts src/lib/requestStatus.test.ts` | 6 тестов прошли |
| `npx jest tests/unit/client-request-visibility.test.ts` | не стартовал: global setup не достучался до Postgres `localhost:5433` |
| Playwright / axe / визуальные ширины | не запускались: нет browser MCP, e2e против живых данных не гонялся |
| Docker `compose up -d --build` | успешно: backend, frontend, db, worker healthy; фронт `200`; миграция `optional_feedback_verdict` применилась |

## Что покрыто тестом

- Переходы статусов заявки.
- Сохранение работ без вердикта и отказ, если нет ни вердикта, ни факта ремонта.
- Намерение unit-теста: CLIENT не получает staffNote, callLog, verdict, actualCause.

## Что не доказано прогоном

Сценарии 1–32 из задания, включая гостевой ИИ, вложения, пять видов документов, кросс-аккаунт, TOTP и CRM. Их поведение выведено из кода, не из браузера.

## Регрессии, которые известны

- Bulk больше не падает целиком на первой невалидной заявке: остальные применяются, ошибки возвращаются в `results`. Старые клиенты, ждавшие только `{ updated }`, поле `updated` по-прежнему получают.
- Автотур менеджера не показывается. Справка в шапке остаётся.
- Привязка гостя без подтверждённого телефона теперь 409 `PHONE_UNVERIFIED`. Это намеренное ужесточение.

## Интеграции

Живой экспорт в CRM не вызывался. Outbox по-прежнему пишется кодом.
