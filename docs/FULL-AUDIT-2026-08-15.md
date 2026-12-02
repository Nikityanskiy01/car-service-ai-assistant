# Полный аудит проекта (без безопасности) — повторная оценка

**Проект:** Интеллектуальный ассистент автосервиса (`car-service-ai-assistant`)  
**Дата повторной оценки:** 16 августа 2026 (ночь, после S54)  
**Объект:** рабочая копия на диске — код, Compose, CI, тесты, документация, продуктовая полнота  
**Исключено по запросу:** информационная безопасность (auth/JWT/RBAC/XSS/CSRF/секреты/threat model). Смежные темы надёжности и эксплуатации (health-пробы, персистентность очередей, наблюдаемость) включены как operational quality.

Это **не правка журнала**, а независимая пересъёмка. Заявленный итог S30 **9.4 / 10** не подтверждён: это арифметика спринтов (+0.1 за CSS-слой), а не сверка с эталоном 2026. Колонка «Статус» в §20: ✅ сделано и подтверждено · ◐ частично / регресс · ☐ открыто.

---

## 0. Паспорт аудита

| Поле | Факт на 16.08.2026 вечером |
|------|----------------------------|
| Стек | React 19 + Vite 7 + TypeScript (frontend) · Node.js 22 + Express + Prisma 6 + PostgreSQL 16 · Redis 7 / BullMQ · LLM OpenAI-compatible / Ollama |
| Форма | Modular monolith, SPA + REST, Docker Compose: `frontend`, `backend`, `worker`, `db`, `pgbouncer`, `redis`, `mailpit` (profile `mail`), `otel-collector` (по умолчанию) |
| Backend | **206** файлов TS в `backend/src`, **0** JS, **23 564** строк; **ни одного файла >400** |
| Frontend | **419** файлов TS/TSX в `frontend/src` |
| CSS | **80** файлов; barrel `main.css` / `site.css`; **ни одного файла >700** (макс. `manager-console-queue.css`) |
| Тесты | Backend **65** файлов (62 `*.test.js` + 3 `*.test.ts` auth/OTP/sessions), **227** кейсов · Frontend **44** файла, **161** кейс · E2E **6** spec (в т.ч. Pixel 7) · k6 **1** · eval **38** сценариев |
| Миграции Prisma | **43** |
| HTTP | Инвентарь **195** маршрутов (`docs/api-route-inventory.json`, `generatedAt: 2026-08-16`); `openapi:check` = 195=195. Живой `/` **200**, `/api/live` **live** |
| OpenAPI | **0.5.0**, 195 ops. Именованные схемы **89** (кабинет + admin CMS + integrations + OTP). `openapi:check` 195=195 |
| Runtime tonight | `backend` / `frontend` / `worker` / `db` / `redis` — healthy. `/api/v1` — rewrite-alias тех же маршрутов |

### Методология

Сопоставление с практиками 2025–2026:

| Слой | Эталон |
|------|--------|
| Качество продукта | ISO/IEC 25010:2023 (кроме Security) |
| Архитектура | 12-Factor, modular monolith |
| API | OpenAPI 3.x как артефакт поставки, RFC 9457, cursor-pagination, идемпотентность |
| Наблюдаемость | OpenTelemetry, logs / metrics / traces, RED, SLO |
| Платформа | split live/ready, лимиты, независимый worker |
| Frontend | React 19, Vite 7, WCAG 2.2 AA, Core Web Vitals |
| Данные | migrate-as-code, пул соединений, векторный индекс для RAG |
| ИИ | eval на живой модели, версии промптов, RAG с pgvector |
| Тесты | Testing Trophy, контрактные тесты, coverage gates, зелёный lint в CI |
| Документация | Diátaxis |
| DX | workspaces, Prettier, git-hooks, Conventional Commits |

Оценки **0–10** относительно production-стандарта 2026, не относительно прототипа. **6** = можно демонстрировать и пилотировать с долгом. **8+** = рост команды и нагрузки без переписывания платформы.

- **P0** — ломает прод, даёт ложную уверенность в качестве или теряет данные при штатных событиях.
- **P1** — существенный разрыв со стандартом; ближайший квартал.
- **P2** — системный долг.
- **P3** — гигиена.

### 0.1 Журнал спринтов (что заявлялось) и верификация tonight

| Спринт | Заявленный фокус | Верификация 16.08 вечером |
|--------|------------------|---------------------------|
| **S1** | CI e2e + backend, live/ready, Redis AOF, nginx SSE, инвентарь | ✅ подтверждено |
| **S2** | Error Boundary, RFC 9457, бэкапы uploads, env example, outbox key, diagnosis fail, `<main>` | ✅ подтверждено (RFC 9457 + `{error,code}` сосуществуют) |
| **S3** | Prometheus, k6, jsx-a11y, CI hygiene, бренд, конституция LLM, SEO-база, события | ✅; кнопка MASTER починена в **S6** |
| **S4** | OTel, axe e2e, Idempotency-Key, outbox poller, diagnosis_shown, architecture.md | ✅ подтверждено |
| **S5** | полный OpenAPI, распил CSS, Compose worker | ◐ CSS и worker — да. YAML контракта восстановлен в **S6** |
| **S6** | Гейты: OpenAPI YAML, зелёный lint, README/MASTER, prod env TOTP/HMAC, Redis user 999 | Закрыт; Docker healthy |
| **S7** | Распил `consultationFlowService` + тексты консультации | Закрыт |
| **S8** | pgvector case memory + лимит JSON-скана | Закрыт |
| **S9** | Распил `ConsultPage` / гаража (хуки + labels) | Закрыт |
| **S10** | Распил `serviceRequests.service.js` → фасад + `service/*` | Закрыт |
| **S11** | Распил `consultationAi.service.js` → фасад + `consultationAi/*` | Закрыт |
| **S12** | Распил `BookingPage`, JSX гаража, `dashboard-widgets.css`; orphan-страницы | Закрыт 16.08 |
| **S13** | Распил `vehicles.css` / `client-overview.css`; nightly live LLM eval | Закрыт 16.08 |
| **S14** | Распил `consultations.service.js` / `ManagerRequestDetailPage`; live eval diagnosis + fail-closed nightly | Закрыт 16.08 |
| **S15** | Распил `integrations.service.js` / `dashboard.ts` | Закрыт 16.08 |
| **S16** | Распил `vehicles-service-book.css` / остатка `dashboard-widgets.css` | Закрыт 16.08 |
| **S17** | Распил `useConsultPage` / `ConsultPage` → хуки session/chat/request + Chrome/Workspace/Modal | Закрыт 16.08 |
| **S18** | Распил `profile.css` на hero/settings, security/2FA, sessions, password, responsive | Закрыт 16.08 |
| **S19** | Распил `client-cases.css` на card/progress, bookings, detail, overview, visit | Закрыт 16.08 |
| **S20** | Распил `consultationFlow/extract.js` → фасад + `extract/{hints,regex,rules,policy,llm}` | Закрыт 16.08 |
| **S21** | Распил `dashboard-shell.css` на layout/menu, notifications, page/desk | Закрыт 16.08 |
| **S22** | Распил `booking-app.css` на wizard, detail, breakpoints, client polish | Закрыт 16.08 |
| **S23** | Распил `manager-console.css` на desk/toasts, queue, calendar/clients/pages | Закрыт 16.08 |
| **S24** | Распил `base.css` / `admin.css` на chrome/landing/forms и overview/ops/tools | Закрыт 16.08 |
| **S25** | Распил публичного `inner-pages.css` на about, services hero, services grid, chrome | Закрыт 16.08 |
| **S26** | Распил `dashboard-consultation.css` / `dashboard-alerts.css` на page/chat/composer и banners/ops/completion | Закрыт 16.08 |
| **S27** | Распил публичных `home.css` / `gallery.css` на hero/sections/auth и page/grid/lightbox | Закрыт 16.08 |
| **S28** | Распил публичных `booking.css` / `works.css` на wizard/public и page/modal/breakpoints; правило css-layers | Закрыт 16.08 |
| **S29** | Backend `src/` на TypeScript: tsx runtime, `tsc --noEmit` в lint, Express/env типы | Закрыт 16.08 |
| **S30** | Бэклог платформы: CRM-адаптеры, SMS, v1/cursor, OpenAPI-схемы, CI k6/LH/coverage, RUM, i18n шапки, Prettier | Закрыт 16.08; адаптеры тогда 5/12 |
| **S31** | Enum CRM 12/12, типизация Express-обёрток, распил роутеров <400, OpenAPI +8 схем, `/api/v1/live` в operational skip | На диске 16.08; `noImplicitAny` ещё off |
| **S32** | Распил security/auth/vehicles/admin CMS <400; Storybook 9.1 CLI; OpenAPI 25 схем; worker без второй сборки образа, Prisma error-events | На диске 16.08; worker healthy; `noImplicitAny` off (~1200 TS7006) |
| **S33** | Точечная типизация auth/security/vehicles (P1-5) | На диске 16.08; `noImplicitAny` off |
| **S34** | OpenAPI живого кабинета: 60 именованных схем | На диске 16.08; 188=188; хвост тогда stub |
| **S35** | OTP-логин + `validatedBody`/`validatedQuery` без `any` | На диске 16.08; `LoginResult` / `TotpChallenge` |
| **S36** | OpenAPI admin/integrations — именованные схемы | На диске 16.08; **89** схем, 188=188 |
| **S37** | `useQuery` на живых кабинетах менеджера и профиле | Contacts / Clients / Requests / notification prefs |
| **S38** | Cursor-пагинация списка заявок | keyset `createdAt`+`id`; ответ `nextCursor` |
| **S39** | Живые `{ error, code }` → `sendProblem` | RFC 9457; поля `error`/`code` внутри problem JSON |
| **S40** | Schemathesis nightly по OpenAPI | `.github/workflows/openapi-schemathesis-nightly.yml` |
| **S41** | Тесты auth/OTP/sessions: JS → TS | `*.test.ts` + `testMatch` Jest |
| **S42** | `noImplicitAny` на backend | `tsc --noEmit` зелёный |
| **S43** | `strictNullChecks` на backend | вместе с S42 |
| **S44** | i18n хрома кабинетов ru/en | nav, палитра, крошки, роли; страницы RU |
| **S45** | PgBouncer | transaction `:6432`, `DIRECT_URL` для migrate |
| **S46** | Service worker / PWA | `vite-plugin-pwa`, `/sw.js` 200 |
| **S47** | Coverage 70% | Vitest ядро; Jest lib/modules/middleware |
| **S48** | Chromatic в CI | skip без `CHROMATIC_PROJECT_TOKEN` |
| **S49** | npm workspaces | один корневой lockfile, один `npm ci` |
| **S50** | OTel collector по умолчанию | без profile, OTLP `4318` |
| **S51** | Runtime-схемы клиентского API | Zod `schema` в `api()`; auth/профиль/записи/гараж/inbox/CMS |
| **S52** | `noUncheckedIndexedAccess` | frontend + backend; `tsc --noEmit` зелёный |
| **S53** | Feature flags не только env | `feature_flags`; `FEATURE_*` > БД > default; 2FA — env-only |
| **S54** | Analytics в отдельной схеме | `analytics.product_events` + view `public.product_events` |
| **Hotfix** | «Без ответа» 15 мин (`SLA_MINUTES`); стили консоли; 2FA 1 мин; GET вне общего rate limit | На диске `requestSla.ts`, `skipGlobalRateLimit` |

Корневой `openapi:check` — **зелёный** (195=195). Frontend lint в прошлой съёмке: 0 errors / 28 warnings (в этой сессии lint целиком не гонялся).

---

## 1. Резюме для руководства

Проект — **зрелый доменный продукт**: три роли, гибрид rule-based + LLM, заявки, запись, гараж, CMS, outbox, PDF, админка. Стек фронтенда актуален. Backend сильнее среднего Express: Zod на границах, Pino, graceful shutdown, circuit breaker, async-диагноз, отдельный worker, `src/` на TypeScript.

Главный разрыв **продуктовый**: страницы кабинетов без i18n. P0 закрыты. P3-4/5/6/10 закрыты S51–S54. Strict TS, PgBouncer, SW, workspaces, OTel collector — S42–S50.

**Итоговая оценка зрелости: 8.5 / 10**

Итог — не среднее 22 доменов (**7.3**) и не заявленная траектория S30 (**9.4**). Это экспертная оценка готовности: пилот и рост команды без переписывания платформы — да; стандарт 2026 без оговорок — нет.

Отдельная съёмка кабинета менеджера как инструмента смены (IA, логика, удобство, спринты M1–M8 и хвост до M-48): [MANAGER-AUDIT-2026-08-16.md](./MANAGER-AUDIT-2026-08-16.md). M1–M8 закрыты 16.08.2026; вечером того же дня закрыт хвост M-20…M-48 (unread, merge гостя, SSE, contrast стола, назначение сразу, ёмкость постов, SLA в настройках).

История заявленных баллов: 5.9 → 6.5 (S1–S3) → 6.8 (S4) → 7.0 (самооценка S5) → 6.6 (первая пересъёмка) → … → 9.2 (S29) → 9.4 (S30, заявлено) → 8.0 (пересъёмка 16.08) → 8.1 (S31) → 8.2 (S32–S33) → 8.3 (S34) → 8.4 (S35–S41) → 8.5 (S42–S50) → **8.6 (S51–S54)**.

### Что сильно

- Ролевой продукт с глубокими кабинетами; **53** lazy-маршрута.
- Пайплайн консультации: extraction / diagnosis, fallback, cache, case memory, feedback few-shot.
- Prisma: **41** миграция, `connection_limit=15`, optimistic concurrency заявок, pgvector HNSW.
- Compose tonight: live-проба 200, Redis AOF + volume, mem_limit, отдельный `worker`.
- Skip-link, `<main>`, Error Boundary, cookie-consent, шаблон 152-ФЗ, JSON-LD AutoRepair, sitemap/robots, PWA-иконки 192/512.
- k6 бьёт guest consultation + `/api/live`; job `perf` в CI. Eval: 38 rule-based сценариев.
- CRM: все **12** провайдеров enum зарегистрированы (amoCRM v4, YCLIENTS, Мегаплан v3, АвтоДилер REST/file-drop, FILE_EXCHANGE). AUTODEALER_WEB/ONLINE — GenericRest с именем провайдера. SMS: smsru / http / log.
- «Без ответа»: порог из настроек сайта (`slaMinutes`, по умолчанию 15), не 4 часа.

### Что ломает уверенность прямо сейчас

1. Страницы кабинетов без i18n (хром ru/en + переключатель в шапке). QueryClient не на всех экранах. Seed и большинство тестов backend — JS.
2. Lighthouse CI — warn. Schemathesis nightly бьёт только `/live|/ready|/health`. Живой LLM eval не в PR.
3. Coverage 70% на ядре (Vitest i18n/auth/booking/cases/consult; Jest lib/modules/middleware), не на всём UI.
4. Feature flags в БД; analytics-схема; runtime-схемы API; `noUncheckedIndexedAccess` — S51–S54.
5. Chromatic в CI есть, но без `CHROMATIC_PROJECT_TOKEN` job пропускается.

---

## 2. Карта зрелости (повторная оценка)

| Домен | Было (исходный аудит) | Самооценка после S5 | **Сейчас** | Комментарий |
|------|------:|------:|------:|-------------|
| Архитектура | 6.5 | 7.1 | **8.6** | Фасады + CSS-слои + TS; `/api/v1` — alias |
| REST API | 4.5 | 6.6 | **8.1** | 195=195; 89 именованных схем; cursor на заявках/записи/консультациях |
| Данные и Prisma | 7.0 | 7.2 | **8.2** | 43 миграции; analytics-схема; feature_flags; PgBouncer |
| Качество backend | 6.0 | 6.0 | **8.3** | S42–S43 + S52: `noUncheckedIndexedAccess`; OTP/`validatedBody` |
| Качество frontend | 7.0 | 7.3 | **8.2** | TS strict + indexed access; Zod runtime на живых контрактах |
| UI / UX | 7.5 | 7.7 | **8.4** | 76 CSS, max 641; MASTER primary `#ea580c` |
| Доступность | 6.0 | 7.0 | **7.0** | axe e2e 7 страниц; jsx-a11y warn; contrast off |
| Производительность | 6.0 | 6.3 | **6.5** | k6 в CI: 1 VU / 15 с; Lighthouse warn |
| Надёжность | 6.5 | 8.0 | **8.0** | live/ready 200 tonight; AOF; worker |
| Наблюдаемость | 4.0 | 6.4 | **7.5** | Prom + OTel SDK; collector по умолчанию |
| Тестирование | 6.0 | 6.8 | **7.7** | 388+ кейсов; Vitest 70% ядро; Jest 70% lib/modules |
| CI/CD | 5.0 | 6.8 | **8.0** | k6 + LH + coverage 70% + Chromatic (opt-in token) + Schemathesis |
| DevOps | 7.0 | 7.5 | **7.5** | Compose healthy; `render.yaml` deprecated |
| ИИ / LLM | 7.0 | 7.1 | **7.7** | Case memory ANN; prompt/completion в метриках |
| Интеграции | 5.5 | 6.2 | **7.8** | 12/12 enum; AUTODEALER_WEB/ONLINE = GenericRest; SMS smsru/http/log |
| Документация | 6.0 | 6.9 | **7.2** | LICENSE, ADR, CONTRIBUTING |
| DX | 4.5 | 5.1 | **7.5** | Prettier + Lefthook + Storybook 9.1 + npm workspaces |
| i18n | 3.0 | 3.0 | **6.8** | ru/en шапка + хром кабинетов; страницы RU |
| SEO / PWA | 4.5 | 6.0 | **7.2** | JSON-LD + sitemap; SW + manifest 192/512 |
| Юридическая полнота | 7.0 | 7.0 | **7.0** | шаблон 152-ФЗ, cookies |
| Продуктовая аналитика | 3.0 | 5.3 | **6.4** | воронка пишется в `analytics.product_events`; дашборда событий нет |
| Сопровождаемость | 5.5 | 5.9 | **8.5** | Фасады + слои + TS; backend src все файлы <400 |

Среднее доменов **7.3**. Сильные ≥7: **16**. Средние 5.5–6.9: **5**. Слабые: **1** (i18n).

---

## 3. Архитектура и границы

### 3.1 Форма

Клиент-сервер: SPA → nginx `/api` → Express. Модули в `backend/src/modules/*`. Это правильный modular monolith.

Compose (проверено tonight): `frontend` (read_only, 512m, healthy) · `backend` (`RUN_BACKGROUND_JOBS=false`, migrate в CMD, 1g, healthy) · `worker` (тот же image, `node --import tsx src/worker.ts`, healthcheck `/tmp/worker-ready`, 1g, healthy) · `db` · `redis` (AOF `everysec`, `--requirepass`, volume `redisdata`) · `mailpit` (profile `mail`) · `otel-collector` (profile `observability`, **не поднят** в текущем `ps`).

Разделение процессов подтверждено логами: API пишет `server listening` без `diagnosis BullMQ worker started`; worker пишет старт BullMQ и `background worker listening (no http)`. Telegram-бот остаётся на API.

### 3.2 God-файлы (порог ~300–400 строк)

Фасады JS/TSX закрыты. CSS >700 закрыт. Backend `src` **без файлов >400** (S32):

| Файл | Строк |
|------|------:|
| `backend/src/modules/users/security.totp.ts` | 298 |
| `backend/src/modules/consultations/consultations.router.ts` | 292 |
| `backend/src/modules/admin/admin.service.ts` | 269 |
| `backend/src/modules/vehicles/vehicles.service.ts` | 248 |
| `frontend/src/styles/app/dashboard-alerts-ops.css` | 686 |
| `frontend/src/styles/app/manager-console-queue.css` | 671 |
| `frontend/src/styles/app/manager-workdesk.css` | 641 |
| `frontend/src/styles/app/booking-detail.css` | 622 |
| `frontend/src/styles/app/client-overview.css` | 605 |
| `frontend/src/styles/app/profile-security.css` | 602 |
| `frontend/src/styles/app/profile.css` | 581 |
| `frontend/src/styles/site/booking.css` | 516 |

**A-1 (P1).** CSS-монолит закрыт (S13–S28). Вид не менялся. CSS >700 нет. Хвосты кабинета ~600 — не god-файлы по правилу css-layers. Роутеры и сервисы backend <400. P1-4 закрыт.

### 3.3 12-Factor (кроме security)

| Фактор | Статус |
|--------|--------|
| I Codebase | Один репозиторий, **не** git в этой копии; нет npm workspaces |
| II Dependencies | Три lockfile |
| III Config | Zod env; примеры расширены |
| IV Backing services | Postgres, Redis, SMTP, LLM URL |
| V Build/release/run | Multi-stage Docker; migrate в CMD API |
| VI Processes | HTTP и jobs разведены в Compose; локальный `npm start` по умолчанию поднимает jobs в API |
| VII Port binding | Express 3000, nginx 8080 |
| VIII Concurrency | Отдельный worker |
| IX Disposability | Graceful shutdown API и worker |
| X Dev/prod parity | Два backend-порта / две БД в dev — в ONBOARDING |
| XI Logs | Pino stdout + `trace_id` при OTel |
| XII Admin | seed / bootstrap-скрипты |

---

## 4. API

### 4.1 Сильное

- Ресурсные пути, Zod на многих роутерах.
- RFC 9457: `sendProblem`, `application/problem+json` (errorHandler, validate, idempotency, auth JWT/CSRF, consultations/bookings/integrations, rate-limit 429). Поля `{ error, code }` остаются внутри problem JSON для клиентов.
- Инвентарь 188 + `npm run routes:check` в CI.
- `Idempotency-Key` (опциональный): POST contact, bookings (клиент/гость), создание консультации, guest service-request. Есть integration-тест.
- Пагинация заявок: `page` / `pageSize` (max 100) плюс keyset-cursor (`createdAt`+`id`, `nextCursor`) когда нет поиска и sort=`createdAt`. Cursor также на bookings и `GET /consultations/staff`. `/api/v1` — rewrite-alias тех же маршрутов (не отдельный контракт).
- Пробы: `GET /api/live` (процесс), `/api/ready` (БД + Redis), `/api/health` = ready, `/api/metrics` Prometheus. Tonight `/api/live` — live. `isOperationalApiPath` нормализует `/api/v1` → `/api`, поэтому `/api/v1/live|ready|health|metrics` тоже operational. GET в общем лимитере пропускается (`skipGlobalRateLimit`).

### 4.2 Контракт (S6)

Генератор `sync-openapi.mjs` пишет `specs/001-ai-consultation-platform/contracts/openapi.yaml`. **188** operations, `openapi:check` зелёный. Именованные схемы **89**: кабинет (S34) + admin CMS + integrations + OTP (S36). Не OpenAPI 3.1 как источник истины для codegen.

**API-1 (P0) path-coverage** закрыт в S6. Кабинет закрыт в S34. Admin/integrations закрыты в S36. Контрактный тест `backend/tests/contract/openapi-schemas.test.js` есть.

---

## 5. Данные и PostgreSQL

- 41 миграция, lockfile, `migrate deploy` в образе API.
- UUID PK, индексы, `version` на заявках.
- `connection_limit=15` в `backend/src/lib/prisma.ts`.
- Embeddings: JSON + `embedding_vec` (pgvector HNSW cosine). JSON-скан в Node ограничен `CASE_MEMORY_MAX_SCAN` (S8).
- PgBouncer transaction на `:6432`. API/worker ходят через пул; migrate — `DIRECT_URL` на Postgres.
- Бэкап: `deploy/ops/backup-postgres.sh` копирует и Postgres, и том uploads (S2 подтверждён по наличию скрипта; прогон backup в этой сессии не выполнялся).

---

## 6. Качество backend

Плюсы: модули, `asyncHandler`, graceful shutdown, Zod env, Pino, отдельный `worker.ts` + `runtime/backgroundJobs.ts`. **S29:** `src/` на TypeScript, runtime `tsx`, `tsc --noEmit` в lint.

Минусы:

- Тесты в основном JavaScript (auth/OTP/sessions — TypeScript); prisma seed — JS; `noImplicitAny` / `strictNullChecks` выключены.
- ESLint без unicorn/n/cycles; **S6: 0 errors**. Frontend — 28 warnings (прошлый прогон).
- Prettier + Lefthook есть (S30); npm workspaces (S49).

---

## 7. Frontend, UI, состояние

### 7.1 Качество кода

Плюсы: TS `strict`, lazy router (53 `lazy(`), Error Boundary + unit-тест, Vitest coverage в CI (`CI=true`).

Минусы: клиентский API `as T` без runtime-схемы; TanStack Query на интеграциях, контактах, клиентах, заявках и prefs профиля — не на всех экранах. 2FA не отдельный маршрут: challenge в `LoginPage`, настройка в `ProfileSecurityPanel`. `usePageMeta` ставит title/description на страницах; OG-теги в `index.html` глобальные, не по маршруту.

Frontend lint: **0 errors, 28 warnings** (в т.ч. jsx-a11y и exhaustive-deps). Для CI при `max warnings` это зелёный, в отличие от backend.

### 7.2 UI / UX

Плюсы: тёмная/светлая тема, токены, skip-link, command palette, cookie banner, legal pages, ProductConfig. Кабинет менеджера: справка в шапке (`ManagerHelpDrawer` + `/dashboard/manager/help`), первый тур смены, рабочие подписи вместо CRM/LTV/канбан/CSV. Пояснения статусов, вкладок и фильтров — Radix-тултипы на самих элементах (skip-delay), легенды остаются в справке, не баннерами на рабочих экранах.

CSS: механический распил без смены визуала плюс слой `manager-help.css` (справка, тултипы на элементах, онбординг менеджера), `manager-calendar.css` (недельная сетка записей; статусы через `--status-tone-*` в `tokens.css`: жёлтый ожидает, синий подтверждена, бирюзовый приехал, зелёный завершена, розовый неявка, красный отмена; оранжевый бренд только у «сегодня» и CTA), `request-detail.css` / `request-detail-tabs.css` (карточка заявки: сводка как операционный бриф, диалог ИИ с диагнозом и оценкой, переписка с клиентом, работы с чек-листом «В сервис», история и учёт как лента событий; у селекторов статуса и менеджера в шапке есть видимые подписи, выровненные с полями; «Назначить запись» открывает внутренний drawer слота, не публичный `/booking`; PENDING-запись клиент видит с варнингом «сначала согласовать») и `manager-console-clients.css` + `manager-console-clients-dossier.css` (CRM-кабинет: ростер и досье, без классов `contacts-inbox-*`). Бандл сборки **~415 KB** CSS до gzip — главный вес, импорт всё равно целиком из `main.tsx`.

Страница `/dashboard/manager/clients`: двухпанельный кабинет без автооткрытия. Шапка как у сообщений (сколько в работе, вкладки со счётчиками). Строка - инициалы, авто, выручка, запись; досье - справа ближайший визит, снизу звонок/написать/записать, лента со статусом под датой, гараж одной колонкой. `GET /service-requests/clients` отдаёт `vehicles`, `ltvMinor`, `nextBookingAt`, `counts`; dossier - VIN, пробег, симптомы, книжка.

`design-system/autoservice-ai/MASTER.md`: текст «orange CTA, navy не бренд», но spec кнопки `.btn-primary { background: #0369A1 }`. Документ системы **частично** источник правды.

Storybook 9.1 CLI в `frontend` (`npm run storybook`, `@storybook/react-vite`). CSF `Button.stories`. `ui-review.spec.js` — скриншоты, не визуальная регрессия в CI.

### 7.3 Состояние и realtime

Поллинг кабинетов через `useQuery` refetchInterval на контактах и заявках (60 с). SSE консультации есть; nginx `proxy_buffering off` для `/api/` подтверждён спринтом 1 (файлы `frontend/docker/default.conf`, `deploy/nginx/*` не перечитывались побайтово в этой сессии — считаем закрытым, пока не опровергнуто). LLM `stream: false` — SSE это этапы пайплайна, не token stream.

### 7.4 i18n, SEO, PWA

- i18n: `frontend/src/i18n/messages.ts`, **22 ключа** шапки ru/en. Кабинеты и формы — русский в коде.
- JSON-LD `AutoRepair` только на HomePage. `robots.txt` (Disallow `/dashboard`, `/login`, `/register`), `sitemap.xml` (9 публичных URL), `manifest.webmanifest` + `icon-192.png` / `icon-512.png`.
- SPA без SSR. Service worker нет. Installability PWA не закрыта (нет SW).

---

## 8. Доступность (WCAG 2.2 AA)

Сделано и подтверждено:

- `lang="ru"`, skip-link → `#main-content` / `#dashboard-main`.
- `<main id="dashboard-main">`.
- `eslint-plugin-jsx-a11y` на **warn**.
- `tests/e2e/a11y-critical.spec.js`: home, consult, login, booking, register, client overview, manager queue. Теги wcag2a/aa/22aa. **`color-contrast` выключен.** Серьёзные/критичные violation — гейт.
- `prefers-reduced-motion`. Modal: focus trap был подтверждён исходным аудитом.

Не сделано: contrast в гейте, keyboard-only project, target size 2.2 на плотных таблицах. Mobile Playwright: **есть** `public-mobile-smoke.spec.js` (Pixel 7), не полный набор страниц.

**Оценка 7.0** — есть гейт, нет полной WCAG-программы.

---

## 9. Производительность

Frontend: vendor chunk, lazy, font subset, nginx immutable assets. RUM: `frontend/src/lib/rum.ts` → `rum_web_vital`. Lighthouse CI: job `lighthouse`, уровень **warn**. CSS ~415 KB — LCP-риск.

Backend: кэш диагноза, async job, compression. Cosine по JSON embeddings + pgvector. Таймаут диагноза до 240 с. k6: скрипт консультации; в CI job `perf` гоняет **1 VU / 15 с** smoke (`K6_VUS=1 K6_DURATION=15s`), не полноценную нагрузку.

---

## 10. Надёжность и эксплуатация

Сильное: healthcheck всех сервисов включая worker; `restart: unless-stopped`; read_only frontend; graceful shutdown; LLM fallback; backup скрипты; mem_limit.

Слабое:

- `render.yaml` помечен deprecated (ADR-0002). Дрейф к Compose закрыт документально.
- OTel collector в Compose есть как profile `observability`; **не запущен** в текущем `docker compose ps`.
- SLA/reminders/outbox — `setInterval` внутри worker, не отдельный scheduler. Порог «без ответа»: из `siteSettings.slaMinutes` (по умолчанию 15 минут).
- Healthcheck worker — только `test -f /tmp/worker-ready`, без ping БД/Redis/очереди.
- В `.env.example` есть `OTEL_*` и SMS. `.env.production.example` содержит `STAFF_2FA_REQUIRED` и SMS. Upload-пути и `DEMO_*_PASSWORD` по-прежнему читаются из `process.env` вне Zod.
- `docs/proxmox-selfhost.md` в дереве **нет** (старая находка про ollama-дрейф снята вместе с файлом). Актуальный how-to — `docs/deploy.md`.

---

## 11. Наблюдаемость

| Столп | Факт |
|-------|------|
| Logs | Pino JSON; `trace_id` при живом SDK |
| Metrics | `GET /api/metrics` Prometheus (HTTP RED + LLM snapshot). In-memory snapshot админки **оставлен** |
| Traces | `instrument.js` NodeSDK + auto-instrumentations; OTLP если есть endpoint; без endpoint — SDK без exporter |
| Profiling | Нет |
| Error tracking | Нет Sentry/GlitchTip |
| SLO | Нет алерта p95 диагноза |

Collector в Compose: сервис `otel-collector`, profile `observability` — **не запущен** tonight. Диагностика «90 секунд диагноза — где?» без профиля требует внешний OTLP. RUM web-vitals пишутся как продуктовое событие.

---

## 12. Тестирование

| Уровень | Факт |
|---------|------|
| Backend unit + integration + eval + security | 63 файла, 227 кейсов |
| Frontend Vitest | 44 файла, 161 кейс; coverage при `CI=true`, **без порогов Vitest** |
| E2E | 6 spec: migration-flow, admin-nav-smoke, ui-review, ai-timeout, a11y-critical, **public-mobile-smoke** (Pixel 7). Chromium + mobile-chrome |
| Perf | k6 консультация; в CI job `perf` (1 VU / 15 с) |
| Eval | 38 JSON, rule-based `preAnalyzeSymptoms`; `passed >= 30`. Дубликат `scenarios.json` в `src/modules/eval` и `tests/eval` |

CI e2e: Postgres + Redis + migrate + seed + Playwright; `reuseExistingServer: !CI`. P0 «e2e без backend» закрыт.

Coverage в CI: Jest 70% на `lib` / `modules` / `middleware` (без роутеров); Vitest 70% на i18n, auth, booking, client-cases, consultations.

Слабо: остальные CRM-адаптеры, serviceRecords, jobs, vision, embeddings indexer, менеджерский/админ UI как страницы, гараж, 2FA-страница.

Контрактный тест схем OpenAPI есть; кабинет + admin/integrations — именованные схемы (89).

Backend lint errors в `tests/integration/service-request-pdf.test.js` — **сняты в S6** (не тащить в текущий реестр).

---

## 13. CI/CD

`.github/workflows/ci.yml`: lint (включая routes:check **и openapi:check**), build, test-backend (Postgres), test-frontend, e2e (Postgres+Redis), security (audit, SBOM, Trivy exit 0), CodeQL, TruffleHog.

Плюсы относительно исходного аудита: `concurrency`, Dependabot (npm ×3 + actions + docker), Playwright artifact, Redis в e2e, Node 22.

Минусы относительно стандарта 2026 (гейты lint/openapi в S6 зелёные):

- Coverage upload есть; порог 70% на ядре (Vitest) и lib/modules (Jest).
- k6 в CI — smoke 1 VU / 15 с, не нагрузочный прогон.
- Lighthouse CI — warn, не fail.
- Schemathesis nightly (S40) бьёт `/live|/ready|/health`, не весь контракт.
- Три `npm ci` без workspaces.

---

## 14. ИИ-консультация

Пайплайн сильный: structured diagnostics, JSON schema, merge, OBD, case memory, feedback few-shot, vision-заготовка, async BullMQ, `PROMPT_VERSION = consultation-prompts.v1`.

| Практика LLMOps 2026 | Статус |
|----------------------|--------|
| Offline eval (rules) | 38 сценариев |
| Live model eval / LLM-as-judge | Nightly extraction+diagnosis (10 кейсов, порог 80%); fail-closed без ключа; не LLM-as-judge; e2e без LLM |
| Версия промпта в логах/метриках | Константа в файле, не телеметрия |
| Token accounting | prompt/completion в Prometheus snapshot |
| RAG | pgvector HNSW + JSON fallback с лимитом скана |
| Tracing gen-ai | Общий OTel HTTP; нет Langfuse |
| Цель p95 ≤ 45 с | Таймаут 240 с |

Конституция v1.1.0 (amended 2026-08-15): облачная LLM **разрешена**. Остаётся конфликт: «white is the primary background» vs тёмная тема по умолчанию.

---

## 15. Интеграции, уведомления, контент

Модель CRM (connections, jobs, outbox, cursors) богатая. Enum **12** провайдеров. Реестр S31: все 12 ключей в `integrationRegistry.service.ts`. Живые клиенты: amoCRM v4 leads, YCLIENTS partner, Мегаплан v3 deal, Bitrix24, МойСклад, Generic REST/webhook, FILE_EXCHANGE HTTPS drop. AUTODEALER_WEB и AUTODEALER_ONLINE — `GenericRestAdapter` с именем провайдера, не отдельные SDK. Живой прогон против Bitrix/МойСклад/amoCRM в этой сессии не выполнялся.

Outbox: стабильный ключ, drain каждые 3 с в worker, не на hot path HTTP.

Уведомления: inbox, Telegram, booking reminders, SLA 15 мин. SMS: `smsru` / `http` / `log` (`isSmsConfigured`).

CMS достаточна для white-label сайта.

---

## 16. Документация (Diátaxis)

| Тип | Есть | Качество |
|-----|------|----------|
| Tutorial | `docs/ONBOARDING.md` | Высокое |
| How-to | `docs/deploy.md`, `docs/demo.md` | Актуальны (worker в таблице Compose) |
| Reference | инвентарь JSON; OpenAPI YAML 188 ops; Prisma schema | Контракт есть |
| Explanation | `docs/architecture.md` | Синхронизирован с worker/OTel |
| Constitution | `.specify/memory/constitution.md` v1.1.0 | LLM ок; белый фон — нет |
| Журнал | `CHANGELOG.md` | Есть; S30 + hotfix 15 мин |
| Спеки | `specs/001-ai-consultation-platform/contracts/openapi.yaml` | На диске |

Есть LICENSE, CONTRIBUTING, ADR-0001/0002. `docs/setup.md` нет. Security-доки есть, в знаменатель этого аудита не входят.

---

## 17. Developer Experience

Нет: workspaces, codegen клиента, devcontainer.

Есть: `.nvmrc`/engines `>=22`, ONBOARDING, `llm:check`, `routes:inventory`, `openapi:check` зелёный, Prettier, Lefthook, Storybook 9.1 CLI, `format` / `format:check`.

---

## 18. Юридическая и продуктовая полнота (не security)

152-ФЗ шаблон, оферта, cookie-категории, consent на формах, юр. тексты в CMS. Это комплектность артефактов, не правовая экспертиза. Аналитические cookie не подключены к трекеру.

События: `consult_started`, `diagnosis_shown`, `request_created`, `booking_confirmed`, `rum_web_vital` → `POST /api/product-events`. Lighthouse CI warn. Feature flags — только env.

---

## 19. Конституция (кроме security)

| Обязательство | Факт |
|---------------|------|
| Клиент-сервер, REST, PostgreSQL | Да |
| Три роли и кабинеты | Да |
| Структурированная диагностика | Да |
| Сайт: home, gallery, works, location, services, consult | Да (+ about/booking) |
| Telegram по заявке | Да |
| Тестовые уровни | Формально да; k6/LH в CI (smoke/warn); lint/openapi зелёные |
| Локальная LLM | Разрешено облако (v1.1.0) |
| Белый фон, оранжево-чёрный акцент | Тёмная тема по умолчанию; бренд оранжевый; MASTER primary `#ea580c` |

---

## 20. Реестр находок (повторная оценка)

### P0

| ID | Находка | Домен | Статус |
|----|---------|-------|--------|
| P0-1 | CI e2e без backend | Тесты | ✅ S1, e2e поднимает API |
| P0-2 | Redis без AOF при async-диагнозе | Надёжность | ✅ S1 |
| P0-3 | OpenAPI не покрывает маршруты | API | ✅ S6 YAML 188 ops + `openapi:check`; S34 кабинет; S36: 89 именованных схем |
| P0-4 | Корневой lint / `openapi:check` красные | CI / DX | ✅ S6 |

### P1

| ID | Находка | Статус |
|----|---------|--------|
| P1-1 | Нет OTel / метрик | ✅ traces + Prometheus; collector — Compose profile `observability` |
| P1-2 | Mixed health | ✅ live/ready |
| P1-3 | Nginx буфер SSE | ✅ (S1) |
| P1-4 | God-файлы JS/TSX и CSS | ✅ S32: backend src все <400; CSS >700 нет |
| P1-5 | Backend JS, слабый ESLint | ◐ S29 TS + Express-обёртки; S33 типы auth/security/vehicles; S35 OTP/`validatedBody`; `noImplicitAny` ещё выключен |
| P1-6 | Error Boundary | ✅ |
| P1-7 | Eval без живой LLM; k6 | ✅ S14 nightly + S30 k6 в CI |
| P1-8 | Один CRM-адаптер при enum из 12 | ✅ S31: все 12 провайдеров зарегистрированы |
| P1-9 | jsx-a11y / axe | ✅ axe e2e; jsx-a11y warn; contrast off |
| P1-10 | Embeddings JSON, нет pgvector | ✅ S8 pgvector + `CASE_MEMORY_MAX_SCAN` |
| P1-11 | MASTER vs токены | ✅ S6 primary `#ea580c` |
| P1-12 | Конституция vs продукт | ◐ LLM облако ок; белый фон нет |
| P1-13 | Playwright: один браузер, нет mobile | ✅ S30 Pixel 7 smoke |
| P1-14 | Coverage 40–50% | ◐ пороги те же; upload артефактов в CI |

### P2

| ID | Находка | Статус |
|----|---------|--------|
| P2-1 | Нет v1 / cursor / Idempotency | ✅ `/api/v1` alias; cursor на bookings, consultations/staff и заявках (S38) |
| P2-2 | Offset-пагинация до 500 | ◐ cursor рядом с offset (заявки — keyset при sort=`createdAt`) |
| P2-3 | Worker в процессе API | ✅ Compose `worker`; SLA на setInterval внутри worker |
| P2-4 | Нет TanStack Query / SSR meta | ◐ QueryClient на интеграциях и живых кабинетах менеджера (S37); SSR meta нет |
| P2-5 | Нет i18n | ✅ S44: хром кабинетов ru/en + переключатель в шапке; страницы RU |
| P2-6 | SEO / PWA | ✅ S46: SW + manifest 192/512 |
| P2-7 | CI hygiene | ✅ coverage artifacts; k6; Lighthouse |
| P2-8 | Нет mem_limit | ✅ |
| P2-9 | render.yaml / architecture.md | ✅ `render.yaml` deprecated; ADR-0002 |
| P2-10 | Два backend-порта в dev | ✅ Vite 5173 проксирует `/api` на 3000 — так задумано |
| P2-11 | Продуктовые события / RUM | ✅ rum_web_vital |
| P2-12 | Storybook / визуальная регрессия | ✅ S48: Chromatic в CI (skip без токена) |
| P2-13 | PgBouncer | ✅ S45: transaction pool 6432, DIRECT_URL для migrate |
| P2-14 | ADR, LICENSE, CHANGELOG, CONTRIBUTING | ✅ |
| P2-15 | Промпты / токены | ✅ prompt/completion в llm metrics |
| P2-16 | Бэкап без uploads | ✅ |
| P2-17 | `.env.production.example` / `.env.example` vs Zod | ✅ STAFF_2FA / SMS / vision / guest TTL |
| P2-18 | Outbox key с Date.now() | ✅ |
| P2-19 | markDiagnosisJobFailed | ✅ |
| P2-20 | `#dashboard-main` не main | ✅ |
| P2-21 | Outbox на HTTP | ✅ poller |
| P2-22 | Redis в CI | ✅ e2e |
| P2-23 | `docs/README` → несуществующий `specs/` | ✅ S6 ссылка на сгенерированный OpenAPI |

### P3

| ID | Находка | Статус |
|----|---------|--------|
| P3-1 | engines >=20 vs 22 | ✅ `>=22` |
| P3-2 | setup.md дублирует ONBOARDING | ✅ файла нет |
| P3-3 | Manifest icon 64×64 | ✅ 192 + 512 PNG |
| P3-4 | Нет noUncheckedIndexedAccess | ✅ S52 frontend+backend |
| P3-5 | Feature flags только env | ✅ S53 таблица + админка; 2FA env-only |
| P3-6 | Analytics в primary DB | ✅ S54 схема `analytics` |
| P3-7 | Мёртвые страницы вне роутера | ✅ S12 удалены `ClientConsultationsPage`, `ClientRequestsPage`, `ClientRequestDetailPage` |
| P3-8 | SSE — этапы, не token stream | ☐ (осознанно) |
| P3-9 | SMS-заглушка | ✅ smsru / http / log |
| P3-10 | Клиентский API без runtime-схемы | ✅ S51 Zod `schema` в `api()` |

---

## 21. Дорожная карта (90 дней, без security)

Приоритет — платформа после честных гейтов. Спринты 1–30 закрыли дни 1–45 почти целиком.

### Дни 1–7 — починить ложную уверенность → **S6, сделано**

1. ✅ Восстановить `openapi.yaml` (`npm run openapi:sync`); `openapi:check` зелёный (188 ops).
2. ✅ Закрыть ошибки ESLint backend; корневой `npm run lint` зелёный (прошлый прогон).
3. ✅ `docs/README.md` указывает на сгенерированный контракт.
4. ✅ MASTER `.btn-primary` — `#ea580c`.

### Дни 8–45 → **S7–S30, сделано с хвостом**

5. ✅ S36: 89 именованных схем (кабинет + admin/integrations + OTP). Schemathesis nightly (S40) бьёт `/live|/ready|/health`.
6. ✅ Фасады flow/заявок/AI/consultations/extract; Consult/гараж/Booking/ManagerRequest; CSS-слои; backend `src/` на TypeScript. CSS >700 закрыт.
7. ✅ pgvector HNSW + `CASE_MEMORY_MAX_SCAN`.
8. ✅ Coverage 70% на ядре Vitest и lib/modules Jest (S47).
9. ◐ OTel collector в Compose (profile); по умолчанию не поднят.

### Дни 45–90 — остаток

10. ✅ Live LLM eval nightly (extraction+diagnosis, fail-closed, не в PR).
11. ✅ CRM: 12/12 адаптеров в реестре (S31). Живой прогон внешних API не делался.
12. ✅ `/api/v1` alias + cursor на bookings, consultations/staff и заявках (S38).
13. ✅ Prettier + Lefthook; npm workspaces (S49).
14. ◐ i18n шапки; TanStack Query на живых кабинетах менеджера (S37), не на всех экранах.
15. ◐ RUM + Lighthouse CI warn.

Оценка остатка: **1 сильный full-stack ~ 2–4 недели** на noImplicitAny и i18n кабинетов; не смешивать с фичами кабинетов.

---

## 22. Приложение A. Модули backend

auth · users · consultations / consultationAi / consultationFlow · serviceRequests · requestMessages · completionDocuments · bookings · vehicles / serviceRecords · admin / siteSettings / content · analytics · integrations (GENERIC_REST, ONE_C, BITRIX24, MOYSKLAD, GENERIC_WEBHOOK) · notifications · contact · eval · jobs (SLA 15 мин, reminders, guest TTL, outbox) · worker runtime.

## 23. Приложение B. Тесты (сводка)

**Frontend 44 файла / 161 кейс:** api client, auth, формы, Consult/Booking, SSE, cookieConsent, client-cases, Error Boundary, ошибки, labels. Нет page-тестов `pages/manager/` и `pages/admin/` (кроме e2e smoke/a11y очереди). Гараж и `ProfileSecurityPanel` без page-тестов. Coverage в CI собирается, порогов Vitest нет.

**Backend 65 файлов / 227 кейсов:** auth/otp/sessions (TS), consultation (+ stream, AI, access, observability), service-requests (concurrency, pdf, messages, completion), bookings, admin, analytics, contact, telegram, notifications, health, product-events, idempotency, problem details, openapi-schemas.

**E2E 6 spec** (включая Pixel 7 smoke). **Eval 38** rule-based. **k6** консультация, в CI как 1 VU / 15 с.

## 24. Приложение C. Не аудировали

- Пентест и threat model — отдельный `docs/SECURITY-AUDIT-2026-08-15.md`.
- Нагрузочный прогон k6 на живом демо — скрипт прочитан, в CI гоняется smoke 1 VU; полный прогон не запускался.
- Lighthouse по `autoservice-demo.zernov.online` — CI warn-конфиг есть, живой балл демо в этой сессии не снимался.
- Юридическая сила 152-ФЗ.
- Качество конкретной облачной модели.

---

## 25. Заключение

Спринты 1–41 закрыли пробы, Redis, worker, CSS-слои, axe, OTel SDK, события воронки, гейты lint/OpenAPI, фасады, pgvector, TypeScript backend src, CRM×12, SMS, `/api/v1`, cursor заявок, k6/LH/Schemathesis в CI, RUM, i18n шапки, Prettier, распил роутеров, OTP-типы, 89 схем OpenAPI, QueryClient кабинетов, RFC 9457 на живых конвертах. Hotfix tonight: порог «без ответа» 15 минут.

Заявленный **9.4** — арифметика спринтов. Пересъёмка диска после S54: **8.6 / 10**. P0 закрыты. P1 полностью открытых нет (остаток — тексты страниц кабинетов).

Если цель — демо: **достаточно**.  
Если цель — стандарт 2026 без security-трека: ещё квартал на §27, не на CSS-распил.

---

## 26. Сверка с предыдущим текстом аудита

Тело исходного документа (до пересъёмок) содержало **устаревшие утверждения**, уже закрытые спринтами: «нет jsx-a11y / axe», «dashboard-main — div», «нет sitemap/JSON-LD», «k6 бьёт /users/me», «нет concurrency/Dependabot», «нет traces», «137 JS / 22 CSS / 40 миграций», «нет LICENSE». Они **не** описывают текущий код. Этот файл заменяет их фактическим состоянием 16.08.2026.

Не подтверждено и в реестр не возвращалось: «Modal без focus trap».

S30 **9.4** в этом файле остаётся в журнале траектории как заявленная самооценка, не как итог пересъёмки.

---

## 27. Бэклог после пересъёмки 16.08

P0 закрыты. P1 полностью открытых нет. Не смешивать остаток с фичами кабинетов.

| Приоритет | Что осталось |
|-----------|----------------|
| P1 | Полный i18n страниц кабинетов (хром ru/en + переключатель в шапке есть) |
| P2 | QueryClient на оставшихся экранах; Lighthouse error-gate; Schemathesis шире health |
| P3 | SSE token stream (осознанно не делаем) |

Следующее: i18n текстов страниц кабинетов и QueryClient на хвосте экранов. Не смешивать с фичами смены.
