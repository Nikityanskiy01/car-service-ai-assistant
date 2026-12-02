# Функциональная карта кабинета менеджера и кросс-платформенных связей

**Проект:** `car-service-ai-assistant`  
**Дата съёмки:** 30 ноября 2026  
**Тип работы:** анализ без изменений кода, схемы БД, конфигурации и бизнес-логики  
**Назначение:** знание о существующем продукте до UX/UI-редизайна кабинета менеджера. Документ рассчитан на ассистента без доступа к репозиторию.  
**Предыдущие документы (прочитаны, сверены независимо):** `PROJECT_AUDIT.md`, `docs/product.md`, `docs/FEATURES-AND-STACK.md`, `docs/architecture.md`, `docs/MANAGER-AUDIT-2026-08-16.md`, `docs/ai-consultation-flow.md`, `docs/FULL-AUDIT-2026-08-15.md`. Аудит менеджера от 16.08.2026 частично устарел: машина статусов, `adminZone`, курсор календаря, SLA-бейдж и рабочий стол уже другие.

---

## Как читать статусы реализации

| Метка | Значение |
|-------|----------|
| **Реализовано** | Есть UI, API, запись в БД; действие переживает перезагрузку |
| **Частично** | Есть UI и/или API, но цепочка обрывается, ограничена или расходится между экранами |
| **Локально / не персистится** | Работает в сессии браузера, на сервер не пишется |
| **Сидировано / демо** | Данные появляются из seed, не из операционного потока |
| **Не реализовано** | Нет кода, который выполняет заявленное поведение |
| **Проверено кодом** | Чтение исходников |
| **Проверено API** | Read-only вызовы к живому стеку 30.11.2026 |
| **Проверено HTTP публички** | `curl` страниц без входа |
| **Не проверено в браузере** | Нет browser/Playwright MCP в этой сессии; SPA-экраны кабинета не кликались |

В отчёте нет паролей, токенов, секретов интеграций и персональных данных клиентов. Числа демо-стенда — только агрегаты.

---

## 1. Назначение продукта и архитектура

### 1.1 Что это

Веб-платформа автосервиса: публичный сайт, ИИ-диагностика в чате, заявки на обслуживание, запись на визит, гараж и сервисная книжка, три кабинета (клиент / менеджер / администратор), CMS/white-label, исходящие интеграции CRM/учёта, уведомления.

Форма: modular monolith. SPA (React 19) + REST (Express). PostgreSQL 16 + pgvector, Redis, worker (BullMQ/jobs), Nginx. Роли RBAC: `CLIENT`, `MANAGER`, `ADMINISTRATOR`. Гость без аккаунта может пройти консультацию, создать заявку и гостевую запись.

**Продукт не ERP.** В коде нет склада, запчастей, закупок, расчёта зарплаты механиков, полноценной бухгалтерии. «В учёт» — исходящий экспорт заявки в настроенный CRM/1С/файл. Документы выдачи (заказ-наряд, чек, гарантия, акт) — файлы, которые менеджер загружает вручную.

Первичное назначение: приём клиента, ИИ-разбор симптомов, прозрачная коммуникация, управление визитом, обработка заявки до выдачи результата клиенту.

### 1.2 Слои системы

```mermaid
flowchart TB
  subgraph public [Публичный сайт]
    Site[Лендинг / услуги / о сервисе]
    Consult["/consult ИИ-чат"]
    Booking["/booking запись"]
    Contact[Форма на /about]
    Auth[Регистрация / вход]
  end
  subgraph clientZone [Кабинет клиента]
    Overview[Обзор]
    Cases[Обращения Case]
    CBook[Записи]
    Garage[Гараж и книжка]
  end
  subgraph managerZone [Кабинет менеджера]
    Desk[Стол смены]
    Queue[Очередь и канбан]
    Card[Карточка заявки]
    Cal[Календарь]
    CRM[Клиенты и досье]
    Inbox[Сообщения с сайта]
    AIQ[Качество ИИ]
  end
  subgraph adminZone [Кабинет администратора]
    Ops[Операции = те же экраны менеджера]
    Studio[ИИ-студия CMS флаги]
    Integ[Интеграции KPI аудит]
  end
  subgraph core [Ядро]
    SR[ServiceRequest]
    SB[ServiceBooking]
    CS[ConsultationSession]
    Msg[RequestFollowUpMessage]
    Docs[CompletionDocument]
    FB[ConsultationFeedback]
  end
  Consult --> CS
  Consult --> SR
  Booking --> SB
  Contact --> Inbox
  Auth --> clientZone
  CS --> SR
  SR --> Card
  SR --> Queue
  SR --> Cases
  SB --> Cal
  SB --> CBook
  Msg --> Card
  Msg --> Cases
  Docs --> Card
  Docs --> Cases
  FB --> AIQ
  FB --> Garage
  Card --> Ops
```

### 1.3 Роли

#### Гость (нет `User`)

- Может открыть сайт, консультацию (флаг `consult_public`), публичную запись (`booking_public`), форму контакта.
- Консультация живёт в `ConsultationSession` с `guestToken` в sessionStorage.
- Заявка: `POST /api/consultations/:id/service-request-guest` + имя/телефон; `clientId = null`, поля `guestName/guestPhone/guestEmail`.
- Запись: `POST /api/bookings/guest` — **не создаёт заявку**.
- Не видит кабинеты. Документы и переписка недоступны, пока нет аккаунта и привязки.
- Ограничения: rate limit, PoW на создание сессии, идемпотентность публичных POST.

#### Клиент (`CLIENT`)

- Кабинет `/dashboard/client`: обзор, обращения (Case), записи, гараж, профиль, уведомления.
- Создаёт заявку только из своей консультации при полном extraction.
- Не меняет статус заявки. Пишет в follow-up, пока заявка не `COMPLETED`/`CANCELLED`.
- Переносит/отменяет свою запись (перенос `CONFIRMED` → снова `PENDING`).
- Видит итог ремонта и файлы выдачи своей заявки. Не видит внутреннюю заметку в UI (поле всё же отдаётся API — см. §15).
- Настройки каналов уведомлений есть только у клиента.

#### Менеджер (`MANAGER`) — операционный приёмщик

- Не «админ lite». Цикл: очередь после ИИ/сайта → звонок → визит → ответ клиенту → документы и оценка диагноза.
- Доступ: `/dashboard/manager/*`. Администратор с этих URL редиректится в `/dashboard/admin/operations/*`.
- Может: статусы заявок по машине переходов, назначение на себя/коллегу, переписка, запись по заявке, календарь, контакты сайта, досье, загрузка документов, оценка ИИ, ручной экспорт в CRM.
- Не может: CMS, роли пользователей, feature flags, полный CRUD интеграций, журнал админ-аудита, LLM-статус/сценарии (кроме своей страницы качества ИИ).
- Не пишет в ИИ-чат консультации (`blockStaffFromPosting`).

#### Администратор (`ADMINISTRATOR`)

- Пульт сервиса: KPI, команда, ИИ-студия, сайт, интеграции, безопасность.
- Операционные экраны **переиспользуют** страницы менеджера с `adminZone`.
- Дополнительно: аудит записи визита (`GET /bookings/:id/audit` на уровне сервиса только ADMIN), смена ролей, флаги, SLA/посты в site settings.

### 1.4 Как части дополняют друг друга

| Вход | Операционный центр | Выход клиенту |
|------|--------------------|---------------|
| ИИ-консультация | Заявка в очереди менеджера | Обращение Case + диагноз |
| Форма сайта | Инбокс контактов → ручная конвертация | Заявка после convert + claim/attach |
| Публичная запись | Календарь (часто без заявки) | Карточка записи после привязки |
| Менеджер пишет / грузит файлы / ставит итог | Карточка заявки | Сообщения, «Итог в сервисе», книжка |

Единственный обязательный путь к `ServiceRequest`: всегда есть `consultationSessionId` (unique). «Без ИИ» = синтетическая сессия `MANUAL_REVIEW_REQUIRED` при конвертации контакта.

---

## 2. Полный инвентарь функций менеджера

Общие свойства кабинета:

- Оболочка: `DashboardShell` + `ManagerSidebar` (>920px) + `ManagerTopbar` + `ManagerBottomNav` (≤920px) + `CommandPalette` + `ManagerHelpDrawer` + `ManagerOnboarding` + `InboxBell` + Sonner.
- Живые данные: SSE `GET /api/service-requests/events/stream` (debounce 400 мс, инвалидация workdesk/requests/bookings/contacts/clients) + polling 45–90 с.
- totpLock: скрыты сайдбар, таббар, палитра, справка, колокол; доступен только профиль/2FA.
- Персистентность UI: онбординг `managerOnboardingDone`; пресеты очереди `manager-queue-filters-v2` в localStorage.

### 2.1 Рабочий стол — `/dashboard/manager`

| Поле | Факт |
|------|------|
| Где | `ManagerWorkDeskPage.tsx`, rail `WorkdeskRail.tsx`, список `PriorityQueueList.tsx` |
| Что видит | Имя, дата смены, сигналы (SLA, NEW, контакты, оценка ИИ, сбои CRM за 24 ч), фильтр «Все / Заявки / Сайт / ИИ», очередь внимания, ближайшие записи, воронка KPI 7 дней, лента активности |
| Что может | Обновить; перейти по сигналам; `tel:` и копирование телефона; «В работу» (`IN_PROGRESS`); открыть заявку/запись; фильтровать виды внимания |
| Поля | Не форма создания. KPI: `personal.activeRequests`, `messagesSent`, `contactsConverted`; funnel consultations→requests→bookings→completed; `shift.*` |
| Валидация | «В работу» требует `expectedVersion`; 409 при конфликте |
| После действия | Статус в БД, `firstResponseAt` если уход с NEW, автоназначение если пусто, SSE `request.updated`, outbox `request.updated` |
| API | `GET /service-requests` ×4 (NEW, sla, stale, feedback pending, `pageSize=40`); `GET /bookings` курсорами; `GET /contact?status=NEW`; `GET /users/me`; `GET /analytics/manager-kpi?days=7`; `GET /service-requests/activity?limit=10`; `PATCH /service-requests/:id` |
| БД | `ServiceRequest`, `ServiceBooking`, `ContactSubmission`, `User`, агрегаты analytics, `IntegrationJob` (сбои) |
| Персист | Да для статусов. Фильтр очереди стола — React state |
| Клиент | Смена статуса видна в Case. Сообщение не создаётся |
| Админ | Те же заявки в операциях; KPI админа считает те же таблицы за свой период |
| Уведомления/jobs | Telegram новой заявки уже был при создании; SLA-job независимо |
| Зависимости | Очередь, карточка, календарь, контакты, качество ИИ, site settings `slaMinutes` |
| Статус | **Реализовано**. Проверено кодом + API (KPI/shift живые) |
| Ограничения | Выборка стола — до 40 на каждый запрос фильтра, не «все заявки сервиса». `buildAttentionItems` больше не режет до 12 (в отличие от аудита 16.08). Воронка KPI за 7 дней может быть почти пустой при большой исторической очереди. Стол **не** монтируется в adminZone (у админа свой пульт) |

### 2.2 Очередь список — `/dashboard/manager/requests`

| Поле | Факт |
|------|------|
| Где | `ManagerRequestsPage.tsx`, `ManagerQueueTable.tsx`, `ManagerQueueFilters.tsx`, `BulkActionBar.tsx` |
| Что видит | Таблица (широкий экран) / карточки (мобилка), чекбоксы, статусы, SLA, менеджер, телефон, urgency |
| Что может | Фильтры URL: `scope, view, q, page, urgency, feedback, sla, stale, source, period, hasDiagnosis, sort, dir, status/statuses`. Пресеты. Поиск `/`. Enter → карточка. `T` → назначить на себя. Копирование телефона. Смена статуса в строке. Bulk: на себя, назначить, статусы, отмена с ConfirmDialog, «В учёт» |
| Поля фильтров | q до 200 символов; pageSize API max 100; urgency; feedback pending/none/verdict; source guest/registered/contact; period today/7d |
| Валидация | Машина статусов; `SCHEDULED` только при незакрытой записи; optimistic concurrency на одиночный PATCH |
| После | БД + SSE `request.updated` / `request.assigned` / `request.bulk`. Bulk status **без** outbox |
| API | `GET /service-requests`, `GET /service-requests/board`, `PATCH /service-requests/:id`, `POST /assign-to-me`, `POST /bulk/assign`, `POST /bulk/status`, `POST /bulk/export-crm` |
| БД | `ServiceRequest`, `ServiceRequestStatusLog` (bulk тоже пишет лог), `assignedManagerId` |
| Персист | Фильтры в URL — да. Пресеты пользователя — localStorage |
| Клиент | Статус Case |
| Админ | Та же страница `adminZone` → `/dashboard/admin/operations/requests` |
| Уведомления | Клиенту при смене статуса заявки **нет**. CRM только при bulk export |
| Зависимости | Карточка, календарь (для SCHEDULED), интеграции |
| Статус | **Реализовано** |
| Ограничения | Bulk status не ставит `firstResponseAt` и не назначает менеджера (в отличие от одиночного PATCH). Source=contact ограничен 500 converted id. Мобильные карточки: нет bulk checkbox в том же виде, что таблица (см. `ManagerQueueTable`) |

### 2.3 Канбан — `?view=kanban`

| Поле | Факт |
|------|------|
| Где | `ManagerKanban.tsx`, API `GET /service-requests/board` |
| Что видит | Колонки NEW / IN_PROGRESS / SCHEDULED / COMPLETED / CANCELLED; WIP-подсказка на NEW; collapse CANCELLED; load more |
| Что может | Drag-and-drop статуса, Select статуса, чекбокс, открытие карточки |
| Валидация | Те же переходы; pageSize колонки max 50 |
| После | Одиночный PATCH с version |
| API | board + `listServiceRequests` per status для load more |
| Статус | **Реализовано** |
| Ограничения | DnD без записи не пройдёт в SCHEDULED (400 `BOOKING_REQUIRED`) |

### 2.4 Карточка заявки — `/dashboard/manager/requests/:requestId`

Вкладки URL `?tab=`: `summary` (по умолчанию), `consultation`, `messages`, `works`, `history`.

Общий хром (`ManagerRequestChrome.tsx`): prev/next соседи очереди (`readQueueNeighbors`), селектор статуса, `ManagerPicker`, «На себя», `tel:` + копирование, «Назначить запись» (`AssignBookingDrawer`), «В учёт» (sheet), обновление. Polling 45 с пока вкладка видима.

API загрузки: `GET /service-requests/:id`, `GET .../messages?markRead=1` на вкладке messages, `GET /manager/requests/:id/integrations`, `GET /service-requests/managers`, `GET .../status-history`.

Optimistic locking: все PATCH с `expectedVersion`.

#### 2.4.1 Сводка

- Блок звонка: `DID_NOT_REACH` / `AGREED` / `RESCHEDULE` → `callLog` JSON + `firstResponseAt`.
- Внутренняя заметка: textarea max 4000, save on blur → `staffNote`. Видно сотрудникам в UI; в API детали отдаётся и клиенту (UI клиента не показывает).
- `RequestSummaryPanel`: авто, симптомы, ИИ-кратко, записи, переход в переписку/консультацию, телефон.

Персист: да. Клиент: заметка не в UI. Админ: тот же экран.

#### 2.4.2 Диалог ИИ

- `RequestAiBrief`, лента `Message` сессии (USER/ASSISTANT/SYSTEM), фото `ConsultationPhotoGallery`, timeline стадий.
- Менеджер **не** отвечает ассистенту.
- Сбоку `ConsultationFeedbackPanel` variant=evaluation: вердикт CORRECT/PARTIAL/INCORRECT; для PARTIAL/INCORRECT обязательна `actualCause`.
- Empty: «Консультации ИИ не было» для контактных заявок.

API оценки: `PUT /service-requests/:id/consultation-feedback`. Сбрасывает few-shot кэш. Может создать `VehicleServiceRecord` source=`manager_feedback`, если есть vehicle+client и работы/сумма/дата/ЗН.

Клиент видит `worksDone`/сумму/ЗН/дату в «Итог в сервисе», **не** видит вердикт в UI. Вердикт и `actualCause` есть в JSON детали заявки.

#### 2.4.3 Переписка с клиентом

- `FollowUpChatPanel`. Шаблоны `MESSAGE_TEMPLATES`: VIN, запись, фото, перезвоним, авто готово.
- Вложения: JPG/PNG/WebP/GIF/PDF, до 5 файлов, 4 МБ, magic+sanitize.
- Тело до 8000 символов. Пустой текст без файла — 400.
- Закрытые статусы: UI disabled, API 409 `THREAD_LOCKED`.
- Read: `staffMessagesReadAt` при `markRead=1`. Delivery status sent/read относительно `clientMessagesReadAt`.
- Сообщение сотрудника: `firstResponseAt`, автоназначение, `notifyManagerMessage` клиенту (inbox+email/tg/sms по prefs), SSE `request.message`.
- Гость без `clientId`: сообщение сохраняется, клиентский inbox **не** создаётся.

#### 2.4.4 Работы и оценка

- `MasterChecksChecklist` — чекбоксы recommended_checks, **только React state, на сервер не пишется**, сброс при уходе со страницы.
- Feedback variant=works: работы, сумма ₽, номер ЗН, дата, пробег, категория (oil_change/maintenance/brakes/filters/tires/other). Сохранение без вердикта невозможно (нужна оценка на вкладке ИИ).
- `RequestCompletionDocumentsPanel`: виды WORK_ORDER, RECEIPT, WARRANTY, ACT, OTHER (+ label обязательно для OTHER). 8 МБ, max 12 на заявку. Upload/delete. Скачивание через API URL.
- `SimilarCasesPanel`: `GET .../similar-cases` (staff), RAG case memory, до 5 кейсов. Клиенту недоступно.

Пробег в `ConsultationFeedback` **не хранится**; уходит в `VehicleServiceRecord.mileageKm` и может поднять `ClientVehicle.currentMileageKm`.

Уведомление о документе клиенту **только если** `clientId` и статус заявки уже `COMPLETED`.

Удаление документа: строка БД удаляется, файл на диске в `deleteCompletionDocument` **не удаляется**.

#### 2.4.5 История / CRM

- Клиентский таймлайн из статусов, сообщений, записей (сборка на клиенте) + `GET .../status-history`.
- Блок интеграций: links, jobs, retry, внешняя ссылка, sheet экспорта `ManagerRequestExportModal`.
- API: `GET /manager/integrations` (только enabled), `POST /manager/requests/:id/export`, `POST .../retry`.

#### 2.4.6 PDF заявки

- `GET /api/service-requests/:id/export.pdf` — pdfkit, кириллица DejaVu. Доступен клиенту своей заявки и staff. Не путать с PDF консультации и PDF книжки.

### 2.5 Календарь — `/dashboard/manager/calendar`

| Поле | Факт |
|------|------|
| Где | `ManagerCalendarPage.tsx`, `BookingCalendar`, `BookingDrawer`, `AssignBookingDrawer` |
| Виды | day / week / list; URL `view, filter, date, create=1` |
| Фильтры | all / today / mine / with-request / unconfirmed |
| Действия | Обновить; создать запись (drawer, **не** публичный `/booking`); prev/next/сегодня; клик по capacity bar; открыть визит |
| Визит | Подтвердить, приехал, не приехал, отмена, перенос datetime, заметки. Гостевые имя/телефон/email правятся staff, если нет `clientId` |
| Создание staff | Обязателен `serviceRequestId`; статус записи PENDING; нельзя по COMPLETED/CANCELLED заявке; слот в окне часов и capacity `serviceBays` |
| API | `GET /bookings` курсор до 20×100; `POST /bookings`; `PATCH /bookings/:id`; `GET /bookings/:id/audit` |
| Аудит | Роутер пускает MANAGER, **сервис 403** если не ADMINISTRATOR. UI `showAudit` только `adminZone` |
| Клиент | `notifyBookingCreated` (proposedByStaff), confirm/cancel/reschedule |
| SSE | `booking.created` / `booking.updated` |
| Статус | **Реализовано** |
| Ограничения | Публичная запись без заявки видна здесь, но не в очереди заявок. Смена статуса записи **не** меняет автоматически статус заявки. ARRIVED/NO_SHOW клиенту отдельным kind не нотифицируются |

### 2.6 Клиенты — `/dashboard/manager/clients`

- Список: `GET /service-requests/clients` — зарегистрированные CLIENT + гости по `guestPhone`. Фильтры all/active/guests, поиск, сорт activity/recent/name/ltv, пагинация.
- Выбор в URL `?key=`.
- Досье клиента: `GET /service-requests/client-dossier/:clientId` — профиль, заявки, записи, консультации, **сервисные записи**, авто, метрики (ltv из сумм feedback).
- Досье гостя: `GET /service-requests/guest-dossier/:phone` — то же, но `serviceRecords: []` **всегда пустой массив в коде**.
- Привязка гостя: `POST .../guest-dossier/:phone/attach-client` — телефоны должны совпасть; updateMany заявок/записей/сессий; SSE `guest.attached`.
- Действия строки/досье: открыть, copy, `tel:`, канал связи telegram/mailto/sms (deeplink, **не** отправка через платформу), «Записать» → `AssignBookingDrawer`.
- Вкладки досье: history, bookings, consultations, book, timeline + гараж.

Статус: **Реализовано**, с дырой книжки у гостя. Список клиентов грузит всех CLIENT в память на бэкенде.

### 2.7 Сообщения с сайта — `/dashboard/manager/contacts`

- `GET /contact` вкладки NEW/IN_PROGRESS/CONVERTED/CLOSED/all.
- Действия: позвонить, copy, раскрыть текст, «В работу», «Создать заявку», «Закрыть без заявки», контекст «ИИ-диагностика» → `/consult` с prefill гостя.
- Convert: синтетическая COMPLETED-сессия + `ServiceRequest` NEW + `assignedManagerId = текущий сотрудник`. Outbox `request.created`, Telegram новой заявки. **SSE `request.created` не публикуется** (стол/очередь узнают по polling 60 с или ручному refresh).
- CONVERTED нельзя перевести в другой статус (409).
- Назначенный менеджер на контакте есть в API (`assignedManagerId`), в типичном UI convert сам назначает заявку, не обязательно контакт.

Статус: **Реализовано**. Дубликаты формы сайта не дедуплятся — каждое POST создаёт новую `ContactSubmission`.

### 2.8 Качество ИИ — `/dashboard/manager/ai-quality`

- Не шарится с админом: админ — `AdminAiFeedbackPage` по `/dashboard/admin/ai/feedback`.
- `GET /analytics/ai-feedback?days=` периоды today/7/30; CSV download; карточки accuracy/useful; очередь pending; `QuickFeedbackButtons`; графики категорий.
- Pending совпадает с фильтром очереди `feedback=pending` (старше 24 ч, без feedback, статусы IN_PROGRESS/SCHEDULED/COMPLETED).

Статус: **Реализовано**.

### 2.9 Справка, онбординг, command palette

- `/dashboard/manager/help` — статическая `MANAGER_GUIDE_SECTIONS`, без API.
- Drawer по экрану; тур первого входа  (localStorage).
- Ctrl/Cmd+K: навигация, NEW, mine, SLA, канбан, feedback none, сегодня, создать запись `?create=1`, `/consult`.
- Клавиши очереди: `/` поиск, Enter, T назначить.

Статус: **Реализовано** (контент). Онбординг не серверный.

### 2.10 Профиль и безопасность — `/dashboard/manager/profile`

- Общий `ProfilePage`. У staff **нет** вкладки «Уведомления» (только клиент).
- Контакты: fullName, phone, city, telegram, preferredContact; email readonly.
- Безопасность: TOTP, backup codes, пароль, сессии (через profile/security API).
- `STAFF_2FA_REQUIRED` может запереть кабинет в totpLock.

Статус: **Реализовано**.

### 2.11 Уведомления колокола

- `InboxBell` → `GET /users/me/notifications`, unread-count, mark read.
- Операционный код `notifyClient` пишет inbox **только клиенту** заявки/записи.
- У демо-менеджера inbox заполнен `demoStaffInbox.js` при seed. **Новые заявки в колокол менеджера не кладутся.** Алерты смены: Telegram `TELEGRAM_MANAGER_CHAT_IDS` + таблица legacy `Notification`, бейджи навбара, SSE.
- Проверено API: у demo manager unreadCount>0 из сида, не из live-потока заявок.

Статус: UI **реализован**; операционное наполнение для менеджера **частично / демо**.

### 2.12 Мобильная навигация

- Табы: Стол / Очередь / Календарь / Клиенты.
- Sheet «Ещё»: контакты, ИИ, справка, профиль, палитра, локаль, выход, на сайт.
- Бейджи на табах и сумме «Ещё».

### 2.13 Глобальный поиск

- Не полнотекст по клиентам/заявкам в одной строке шапки.
- Очередь: `q` (имя, телефон, марка, симптомы, префикс id).
- Клиенты: свой `q`.
- Command palette — переходы, не поиск сущностей.

Статус: **частично** (поиск внутри разделов, нет единого индекса).

### 2.14 Прочие мелкие действия (обязательны к сохранению)

| Действие | Где | Персист |
|----------|-----|---------|
| `tel:` | стол, очередь, карточка, контакты, клиенты | нет, протокол телефона |
| Копирование телефона + toast | те же | нет |
| mailto / sms / t.me | досье | внешняя программа |
| CSV качества ИИ | ai-quality | файл |
| PDF заявки | карточка / клиент Case | генерация |
| PDF консультации | консультация/клиент | генерация |
| PDF книжки / одной записи | гараж клиента, не менеджер | генерация |
| Открыть CRM URL | history tab | внешняя |
| Prefill `/consult` из контакта | contacts | новая сессия |
| Соседи очереди prev/next | chrome карточки | session/helpers |
| Тема / язык | topbar / Ещё | клиентские prefs UI |
| Skip-link, a11y очереди | кабинет | — |

---

## 3. Матрица кросс-модульных зависимостей

Колонки: секция → действие → предусловия → API → БД → клиент → админ → сайт → ИИ → уведомления → интеграции → файлы → статус.

| Секция | Действие | Предусловия | API | БД | Клиент | Админ | Сайт | ИИ | Уведомления | Интеграции | Файлы | Статус |
|--------|----------|-------------|-----|----|--------|-------|------|----|-------------|------------|-------|--------|
| Стол/очередь | В работу | NEW, version | PATCH status IN_PROGRESS | status, version++, firstResponseAt, assign self, statusLog | Case «в работе» | те же заявки, KPI completed не сразу | нет | нет | нет клиенту | outbox request.updated | mutate.ts, ManagerRequestsPage, PriorityQueueList | Реализовано |
| Очередь | Назначить / на себя | staff | POST assign-to-me / PATCH assign-manager / bulk assign | assignedManagerId, version++ | имя менеджера в детали если отдаётся | список менеджеров включает ADMIN | нет | нет | нет | нет outbox | mutate.ts | Реализовано |
| Очередь | Bulk статус | переходы, booking для SCHEDULED | POST bulk/status | status, logs, version++; **без** firstResponseAt | статус | да | нет | нет | нет | **нет outbox** | mutate.ts | Реализовано с расхождением |
| Очередь | Bulk CRM | enabled connection | POST bulk/export-crm | jobs/outbox | нет | очередь джоб | нет | нет | нет | да | integrations | Реализовано |
| Карточка | Исход звонка | staff | PATCH callOutcome | callLog[], firstResponseAt | нет в UI | история в детали | нет | нет | нет | нет (status не менялся) | mutate.ts | Реализовано |
| Карточка | Заметка | staff | PATCH staffNote | staffNote | **JSON детали содержит поле**; UI клиента не показывает | да | нет | нет | нет | нет | serialize.ts | Реализовано + риск прозрачности |
| Карточка | Сообщение | не CLOSED | POST messages | FollowUpMessage+files, maybe firstResponseAt | inbox MANAGER_MESSAGE + вкладка | activity | нет | нет | email/tg/sms по prefs | нет | requestMessages.service.ts | Реализовано |
| Карточка | Клиент пишет | не CLOSED, свой request | POST messages | то же | свой тред | unreadFromClient, SSE | нет | нет | **менеджеру inbox нет** | нет | то же | Реализовано; обнаружение через бейдж/SSE/polling |
| Карточка | Запись | заявка не закрыта, слот | POST /bookings | ServiceBooking PENDING, audit | «предложено время» | календарь админа | нет | нет | BOOKING_CREATED | нет | staffBooking.service.ts | Реализовано |
| Карточка | Статус SCHEDULED | есть незакрытая запись | PATCH | status | Case | да | нет | нет | нет | outbox updated | requestStatus.ts | Реализовано |
| Карточка | COMPLETED | переход из IN_PROGRESS/SCHEDULED | PATCH | status терминальный | Case завершена; **переписка 409** | да | нет | нет | нет само по себе | outbox | — | Реализовано |
| Карточка | Загрузка документа | staff, ≤12, mime | POST completion-documents | row + disk | список+открытие; notify только если уже COMPLETED | да | нет | нет | COMPLETION_DOCUMENTS | нет | completionDocuments.service.ts | Реализовано |
| Карточка | Удаление документа | staff | DELETE | row; файл остаётся | исчезает из списка | да | нет | нет | нет | нет | то же | Частично (orphan files) |
| Карточка | Оценка ИИ | staff | PUT feedback | ConsultationFeedback upsert; optional VehicleServiceRecord | «Итог в сервисе» + книжка если vehicle | аналитика AI, few-shot | нет | few-shot в промпт если env; **эмбеддинги не пересчитываются** | нет | нет | consultationFeedback.service.ts | Реализовано как описано |
| Карточка | Похожие кейсы | staff, флаг semantic | GET similar-cases | read embeddings | нет | память кейсов админа | нет | retrieval | нет | нет | caseMemory.service.ts | Реализовано |
| Карточка | Экспорт CRM | enabled conn | POST export | outbox+jobs | нет | jobs/conflicts | нет | нет | нет | да | integrations.router.ts | Реализовано |
| Календарь | Подтвердить визит | staff | PATCH CONFIRMED | status, audit | BOOKING_CONFIRMED | да | нет | нет | да | нет | bookings.service.ts | Реализовано |
| Календарь | Перенос | слот свободен | PATCH preferredAt | дата, audit; клиентский CONFIRMED→PENDING | RESCHEDULED | да | нет | нет | да | нет | то же | Реализовано |
| Календарь | Отмена визита | — | PATCH CANCELLED | status | CANCELLED | да | нет | нет | да | нет | то же | Реализовано; заявка сама не отменяется |
| Календарь | ARRIVED / NO_SHOW | staff | PATCH | status | видит статус записи | да | нет | нет | **нет отдельного kind** | нет | то же | Реализовано |
| Клиенты | Attach guest | телефоны равны | POST attach-client | clientId на SR/SB/CS | гостевая история в кабинете | да | нет | нет | нет | нет | dossiers.ts | Реализовано |
| Контакты | Convert | не converted | POST convert-to-request | session+extracted+SR+contact CONVERTED | после attach/claim | да | нет | синтетический диагноз MANUAL_REVIEW | Telegram новой заявки | outbox created | contact.service.ts | Реализовано; нет SSE created |
| Контакты | Закрыть без заявки | не CONVERTED | PATCH CLOSED | status, closedReason | нет | да | нет | нет | нет | нет | contact.service.ts | Реализовано |
| Публичка | Консультация→заявка | extraction complete | POST service-request[_guest] | SR NEW, session COMPLETED, optional vehicle | Case | очередь | нет | диагноз уже в flowState | Telegram + SSE created | outbox created | create.ts | Реализовано; без автоназначения менеджера |
| Публичка | Гостевая запись | booking_public, слот | POST /bookings/guest | SB без SR | email гостю если email | календарь | форма ок | нет | гостевой email | нет | bookings.service.ts | Реализовано; очередь заявок пустая |
| Админ | slaMinutes | site-settings | PATCH site-settings | configJson | нет | да | нет | нет | SLA job/бейджи менеджера | нет | requestSla.ts | Реализовано |
| Админ | serviceBays | — | PATCH | configJson | 409 SLOT_FULL чаще | да | слоты записи | нет | нет | нет | slotCapacity.ts | Реализовано |
| Админ | consult_public / booking_public | flags | PATCH feature-flags | FeatureFlag + env override | кнопки сайта | да | вход в консультацию/запись | выкл консультации | нет | нет | featureFlags.registry.ts | Реализовано |
| Админ | case_memory_semantic | — | flag | — | нет | память | нет | similar-cases semantic | нет | нет | embeddingService | Реализовано |
| Админ | роль пользователя | ADMIN | PATCH admin users | User.role | зона кабинета | да | нет | нет | нет | нет | AdminUsersPage | Реализовано |
| Worker | SLA 15 мин default | NEW/IN_PROGRESS, нет firstResponse, нет slaNotifiedAt | job 60с | slaNotifiedAt, Notification | нет | нет прямого inbox | нет | нет | Telegram менеджерам | нет | slaEscalation.job.ts | Реализовано |
| Worker | Reminders | клиент с clientId | job 5 мин | inbox BOOKING_REMINDER_* | да | нет | нет | нет | да | нет | bookingReminders.job.ts | Реализовано; гости не получают in-app |
| Worker | Guest TTL | сессия без заявки | job 1ч | delete/anonymize | пропажа черновика | нет | нет | нет | нет | нет | guestSessionTtl.job.ts | Реализовано |
| Worker | Outbox drain | PENDING events | job 3с | jobs/attempts | нет | jobs UI | нет | нет | нет | push адаптеров | outboxDrain.job.ts | Реализовано |

### 3.1 Общие экраны менеджер ↔ админ

| Компонент | Manager URL | Admin URL |
|-----------|-------------|-----------|
| `ManagerRequestsPage` | `/dashboard/manager/requests` | `/dashboard/admin/operations/requests` |
| `ManagerRequestDetailPage` | `.../requests/:id` | `.../operations/requests/:id` |
| `ManagerCalendarPage` | `.../calendar` | `.../operations/bookings` (+ audit UI) |
| `ManagerClientsPage` | `.../clients` | `.../operations/clients` |
| `ManagerContactsPage` | `.../contacts` | `.../operations/contacts` |
| `ProfilePage` | `.../profile` | `.../profile` |
| `InboxBell`, `useManagerLiveEvents`, command palette | оболочка | оболочка |

Не шарятся: стол менеджера vs пульт админа; `ManagerAiQualityPage` vs `AdminAiFeedbackPage`; help/onboarding менеджера.

Регресс при редизайне менеджера почти наверняка ударит по операционной зоне админа: одни и те же страницы, хуки, `api/dashboard/*`, типы `ServiceRequest`.

### 3.2 Общие хуки / клиенты API / логика

- `frontend/src/api/dashboard/requests.ts`, `bookings.ts`, `contacts.ts`, `followup.ts`, `analytics.ts`
- `frontend/src/lib/requestStatus.ts` (зеркало переходов) и `backend/src/lib/requestStatus.ts`
- `frontend/src/config/managerPaths.ts`, `dashboardPaths.ts`
- `useManagerLiveEvents`, `useManagerNavBadges`, `useCommandPalette`
- Backend: `serviceRequests.*`, `bookings.*`, `requestMessages.*`, `completionDocuments.*`, `consultationFeedback.service.ts`, `clientNotify.service.ts`

---

## 4. Прозрачность для клиента и жизненный цикл документов

### 4.1 Типы документов и артефактов

| Тип | Кто грузит | Где | Форматы | Лимит | Метаданные | Хранение | Связь | ACL | Скачивание | Замена/удаление | Видимость клиенту | Админ | Гость | Notify | Статус заявки | После COMPLETED |
|-----|------------|-----|---------|-------|------------|----------|-------|-----|------------|-----------------|-------------------|-------|------|--------|---------------|-----------------|
| WORK_ORDER | MANAGER/ADMIN | вкладка «Работы» | jpeg/png/webp/gif/pdf | 8 МБ, ≤12 суммарно | kind, optional label | disk `data/uploads/completion-documents` или `COMPLETION_DOCUMENT_UPLOAD_DIR` | `ServiceRequestCompletionDocument.requestId` | JWT + (staff или clientId=user) | GET file, клиент `openApiFileInNewTab` | delete row (файл-сирота) | список в CaseCompletionPanel при любом статусе, если есть доступ к заявке | да | нет кабинета | только если COMPLETED | не фильтрует list | да, если заявка своя |
| RECEIPT | то же | то же | то же | то же | то же | то же | то же | то же | то же | то же | то же | да | нет | то же | то же | да |
| WARRANTY | то же | то же | то же | то же | то же | то же | то же | то же | то же | то же | то же | да | нет | то же | то же | да |
| ACT | то же | то же | то же | то же | то же | то же | то же | то же | то же | то же | то же | да | нет | то же | то же | да |
| OTHER | то же | то же | то же | то же | **label обязателен** | то же | то же | то же | то же | то же | kindLabel=label | да | нет | то же | то же | да |
| Вложение чата | CLIENT или staff | переписка заявки | те же mime | 4 МБ, ≤5 за сообщение | originalName, mime, size | `request-messages` | `RequestFollowUpAttachment` | доступ к заявке | GET attachment | нет UI удаления | вкладка сообщения | да | нет | нет отдельного на файл | THREAD_LOCKED после close | старые сообщения читаются, новые 409 |
| PDF заявки | генерация | экспорт | PDF | — | снимок заявки | нет файла заранее | — | доступ к заявке | GET export.pdf | — | кнопка в Case | да | нет | нет | любой | да |
| PDF консультации | генерация | консультация | PDF | — | сессия | — | ConsultationSession | доступ сессии | GET consultations/:id/export.pdf | — | да | staff list | гость с токеном сессии | нет | — | да |
| PDF книжки / записи | клиент | гараж | PDF | — | VehicleServiceRecord | генерация | vehicle | владелец авто | vehicles API | клиент не удаляет manager_feedback через обычный CRUD книжки (только client_manual) | гараж | нет прямого UI менеджера кроме вкладки book досье | нет | нет | — | да |
| ИИ-отчёт ConsultationReport | autoSave при диагнозе | БД | JSON/текст | — | session | БД | ConsultationReport | — | отдельного списка в клиентском UI **не найдено** | — | косвенно через сессию | админ не отдельным экраном отчётов | — | нет | — | остаётся |
| Фото консультации | клиент/гость в чате | сообщения + vision | изображения | лимиты consult photo | photo_observations в flowState | сообщения | Message / flowState | сессия | в ленте | нет | диагноз/лента | менеджер галерея | гость в своей сессии | нет | — | в карточке заявки |

Несуществующие как отдельные сущности: «гарантийный документ из 1С», «заказ-наряд из учётной системы» — только ручная загрузка файла. Интеграции не импортируют документы обратно в кабинет (по просмотренному коду исходящий push заявки).

### 4.2 Цепочка загрузки документа выдачи

```mermaid
sequenceDiagram
  participant M as Менеджер UI
  participant API as POST completion-documents
  participant FS as Диск uploads
  participant DB as Postgres
  participant N as notifyClientSafe
  participant C as Кабинет клиента
  M->>API: kind, fileName, mime, base64, label?
  API->>API: role staff, magic mime, sanitize, count less than 12, 8MB
  API->>FS: save storageKey
  API->>DB: ServiceRequestCompletionDocument
  alt clientId AND status COMPLETED
    API->>N: COMPLETION_DOCUMENTS inbox plus channels
  end
  C->>API: GET list
  C->>API: GET file id
  API->>FS: read
  API-->>C: bytes
```

Ошибка загрузки: 400/403, UI `setError`, файл не пишется если валидация до save; если save прошёл, а insert упал — возможен сиротский файл (явной компенсации в сервисе нет).

### 4.3 Итог ремонта vs книжка vs документы

| Данные | Где вводит менеджер | Куда пишется | Клиенту автоматически? | Книжка? |
|--------|---------------------|--------------|------------------------|---------|
| Вердикт ИИ | вкладка Диалог ИИ | ConsultationFeedback.verdict | нет в UI (есть в JSON детали) | нет |
| Реальная причина | то же, обязательно если не CORRECT | actualCause | нет в UI | нет |
| Выполненные работы | вкладка Работы | worksDone | да, CaseCompletionPanel | да, если vehicle+client |
| Сумма | рубли в UI → minor | repairAmountMinor | да | amountMinor |
| Номер ЗН | текст | workOrderNumber | да | workOrderNumber |
| Дата ремонта | date | repairCompletedAt | да | performedAt |
| Пробег | поле UI | **не в Feedback**; VehicleServiceRecord + bump mileage | в книжке/гараже, не в панели итога | да |
| Категория работ | select | только record.category | книжка | да |
| Файлы | панель документов | CompletionDocument | да список | нет авто-привязки файла к record |
| Чек-лист «В сервис» | галочки | никуда | нет | нет |

Синхронизация книжки **существует** (`upsertFromManagerFeedback`), но только при `vehicleId && clientId` и хотя бы одном из worksDone / date / ЗН / суммы. Гостевая заявка без привязки авто **не** пишет книжку. Гостевое досье менеджера книжку не показывает (`serviceRecords: []`).

Клиент сам ведёт `client_manual` записи; менеджерские `manager_feedback` клиент не редактирует тем же CRUD (сервис режет update/delete на client_manual).

Документы остаются доступны после COMPLETED. Переписка после COMPLETED/CANCELLED закрыта на запись, чтение истории остаётся.

---

## 5. Система коммуникаций

### 5.1 Каналы (раздельно)

#### A. Клиент ↔ ИИ (консультация)

- Участники: пользователь (клиент/гость) и ASSISTANT/SYSTEM. Staff не постит.
- Вход: `/consult`.
- Хранение: `Message` + `ConsultationSession.flowState`.
- Доставка: HTTP стрим/ответ того же чата, не inbox.
- Read/unread: нет.
- Гость: guestToken. После claim — `clientId`.
- Вложения: фото анализа (vision), не follow-up.
- Закрытие: сессия COMPLETED при заявке; иначе TTL гостя.
- Это **не** переписка заявки.

#### B. Клиент ↔ менеджер (follow-up заявки)

- Участники: User CLIENT и MANAGER/ADMINISTRATOR.
- Вход клиента: Case `?tab=messages`. Менеджера: карточка вкладка messages.
- Хранение: `RequestFollowUpMessage` + attachments на диске.
- Доставка клиенту при ответе staff: InboxNotification `MANAGER_MESSAGE` + email/Telegram/SMS по `UserNotificationPreference`.
- Доставка менеджеру: **нет** clientNotify; SSE `request.message`, unreadFromClient, polling карточки/стола.
- Read: `clientMessagesReadAt` / `staffMessagesReadAt`.
- Гость без аккаунта: может не иметь кабинета; менеджер всё равно пишет в тред — клиент увидит после регистрации+claim/attach.
- Закрытие: COMPLETED/CANCELLED → 409 THREAD_LOCKED обеим сторонам.
- Клиент **не** начинает тред без заявки (нет заявки — нет messages API). Новый диалог = новая консультация или контакт-форма.

#### C. Форма сайта

- Посетитель → `ContactSubmission`. Не чат. Менеджер обрабатывает инбоксом, не отвечает через форму (нет reply-to-site). Связь: телефон/звонок/`tel:` или convert в заявку и уже follow-up.

#### D. Внутренние заметки

- `staffNote`, `callLog`. Не канал клиенту. Не inbox. Не интеграция.

#### E. Телефон

- `tel:` в UI. Исходы звонка — структурированный лог, не запись разговора и не телефония.

#### F. Шаблоны сообщений

- Только клиентские заготовки в follow-up, локальный фронт `messageTemplates.ts`. Не серверные шаблоны, не SMS-шаблоны.

#### G. In-app inbox

- Модель `InboxNotification` на любого User, но запись из операционного кода — клиентам. UI колокола есть у менеджера/админа.
- Клиент: обзор unread threads + колокол + prefs.
- Mark read: `POST /users/me/notifications/read`.

#### H. Email

- SMTP: верификация, пароль, notification email клиенту, гостевая запись на guestEmail.
- Демо: Mailpit. Если SMTP не настроен — delivery SKIPPED.

#### I. SMS

- smsru / HTTP / log. По умолчанию prefs `channelSms=false`. Требует номер.

#### J. Telegram

- Бот: OTP/привязка `telegramChatId`.
- Клиенту: если prefs и chat связан.
- Менеджерам смены: `TELEGRAM_MANAGER_CHAT_IDS` на новую заявку и SLA. Это **не** личный inbox менеджера в кабинете.
- Legacy `Notification` — журнал Telegram-алертов по заявке.

#### K. Real-time

- SSE только staff `events/stream`. Клиент опирается на refresh/polling страниц, не SSE.

#### L. Предпочтения

- Только клиентский UI профиля. Темы: bookingReminders, messageAlerts, marketing. Каналы: email, telegram, sms. In-app всегда available.

### 5.2 Может ли клиент писать без заявки?

Нет follow-up без `ServiceRequest`. Может: консультация ИИ, форма сайта, публичная запись, регистрация.

### 5.3 Ответ по активной vs завершённой заявке

- Активная: POST ок, менеджер видит unread.
- COMPLETED/CANCELLED: 409 THREAD_LOCKED. Сценарий «новое сообщение после завершения» **не поддержан** без смены статуса (CANCELLED можно открыть в NEW/IN_PROGRESS; COMPLETED терминален — переписку не открыть).

### 5.4 Как менеджер узнаёт о сообщении клиента

1. Бейдж очереди не считает unread messages (считает NEW+SLA).
2. Карточка: `unreadFromClient`.
3. SSE инвалидирует списки, не показывает тост с текстом.
4. Стол — если заявка уже в attention по другим причинам.
5. Колокол менеджера операционно не наполняется.

### 5.5 Sequence: менеджер отвечает клиенту

```mermaid
sequenceDiagram
  participant M as Менеджер
  participant API as POST messages
  participant DB as БД и диск
  participant N as notifyClient
  participant C as Клиент
  M->>API: body plus attachments
  API->>API: not CLOSED, role staff
  API->>DB: message plus files
  alt firstResponseAt empty
    API->>DB: firstResponseAt plus assign
  end
  alt clientId exists
    API->>N: MANAGER_MESSAGE
    N->>C: inbox plus channels
  end
  API-->>M: message plus deliveryStatus sent
  C->>API: GET messages
  API->>DB: clientMessagesReadAt
```

### 5.6 Sequence: клиент пишет менеджеру

```mermaid
sequenceDiagram
  participant C as Клиент
  participant API as POST messages
  participant DB as БД
  participant SSE as liveEvents
  participant M as Кабинет менеджера
  C->>API: body plus files
  API->>DB: insert
  API->>SSE: request.message
  SSE-->>M: invalidate queries
  M->>API: GET messages markRead
  API->>DB: staffMessagesReadAt
```

Нет email/SMS менеджеру на это событие.

---

## 6. Публичный сайт и формы

| Вход | URL / UI | Поля | Валидация FE | Валидация BE | Записи БД | Аккаунт | Консультация | Заявка авто | Запись авто | Менеджер assigned | Куда у менеджера | Notify | Дубли | Связка гость→клиент | Обработка |
|------|----------|------|--------------|--------------|-----------|---------|--------------|-------------|-------------|---------------|------------------|--------|-------|---------------------|-----------|
| ИИ-чат | `/consult` | диалог, опц. авто из гаража, фото, OBD | клиентский flow | rate, flag, extraction completeness на заявку | Session, Message, Extracted, recommendations, embedding при complete | не обязателен | это и есть | нет, кнопка отдельно | нет | нет при создании заявки | очередь/стол | Telegram+SSE при заявке | 409 если заявка уже есть | claim по guestToken после login/verify-email | взять в работу |
| Заявка из чата (клиент) | кнопка в consult | — | complete extracted | isExtractedComplete | SR + vehicle findOrCreate | да | да | да | нет | нет | очередь NEW | да | 409 | — | цикл заявки |
| Заявка из чата (гость) | имя, телефон, email? | да | телефон normalize | SR guest* | нет | да | да | нет | нет | очередь | да | 409 | claim сессии привяжет SR | цикл |
| Запись клиент | `/booking` или из кабинета | слот, опц. vehicle, опц. serviceRequestId | wizard | booking_public, окно часов, SLOT_FULL | ServiceBooking | да | нет | нет | да PENDING | нет | календарь | BOOKING_CREATED | слот 409 | — | подтвердить |
| Запись гость | `/booking` | имя, телефон, email?, слот, consent | да | то же + телефон | SB guest | нет | нет | **нет** | да | нет | только календарь | email если guestEmail | слот | attach по телефону или ручная | подтвердить, при желании связать с заявкой вручную нет UI «привязать запись к заявке» кроме создания staff booking |
| Контакт | `/about` (и CTA) | fullName, phone, message, consent, source | форма | zod, телефон, consent | ContactSubmission NEW | нет | нет | нет | нет | опционально позже | Сообщения с сайта | нет Telegram на контакт | нет дедупа | convert + attach | в работу / заявка / закрыть |
| Регистрация | `/register` | контакты, пароль, consent | да | auth | User CLIENT, ConsentEvent | создаёт | нет | нет | нет | — | клиенты после появления | verify email | unique email | claim не на submit | войти |
| Verify / login | `/verify-email`, `/login` | — | — | — | cookies | да | claim если token в storage | привязка SR сессии | записи claim не делает | — | заявки появляются у клиента | — | — | claimSession | — |
| Услуги / CTA | `/`, `/services` | — | — | — | нет | — | ссылка consult | нет | ссылка booking | — | косвенно | — | — | — | — |
| Юр. / cookie | privacy, terms, banner | согласие cookie | — | ConsentEvent при нужных POST | — | — | — | — | — | — | нет очереди | — | — | — | — |

Формы «визуально есть, к операционке слабо привязаны»: публичная запись без заявки — календарь видит, очередь заявок нет. CTA услуг не создают заявку сами. `ConsultationReport` пишется, отдельного экрана нет.

Idempotency-Key на публичных POST (контакт, booking, создание консультации).

---

## 7. ИИ-диагностика и менеджер

### 7.1 Сбор

Чат собирает: марка, модель, год, пробег, симптомы, условия, OBD, фото (vision → `flowState.photo_observations`). Сценарии/вопросы админа влияют на стартовый flow (`ConsultationScenario` / questions / hints). Плейбуки rule-based: engine-misfire, no-start, check-engine, overheat, suspension, brakes, AT, battery, AC, oil-leak, hub-bearing, planned-maintenance.

### 7.2 Выход диагноза (flowState.diagnosis и поля сессии)

Типично в JSON: summary, urgency, confidence, estimated_cost_from / session.costFromMinor, probable_causes, recommended_checks, status, analysis_available. `DiagnosticRecommendation` таблица. `confidencePercent` на сессии.

Похожие кейсы в промпт: `getRelevantCases` (pgvector при флаге + lexical). Клиенту RAG не показывается. Менеджеру — similar-cases.

### 7.3 Консультация → заявка → менеджер

Snapshots: make/model/symptoms. Optional `ClientVehicle`. Session COMPLETED. Менеджер видит бриф, ленту, фото, urgency, confidence, checks.

### 7.4 Feedback → будущее

| Механизм | Есть? |
|----------|-------|
| Few-shot в промпт | Да, если `CONSULTATION_FEEDBACK_FEW_SHOT_ENABLED`. Берутся CORRECT и PARTIAL с actualCause. В пример: verdict, anonymized vehicle, category. **Без** actualCause/симптомов клиента |
| Переобучение модели | **Нет** |
| Переиндексация embeddings от feedback | **Нет** (`indexConsultationCase` при complete диагноза) |
| Метрики админа/менеджера | Да, `consultation_feedback` агрегаты |
| Книжка клиента | Да при условиях §4.3 |
| Eval golden set админа | Отдельный `/api/admin/llm-eval`, не то же что feedback менеджера |

Не описывать feedback как training.

### 7.5 Заявки без живого диагноза

Только convert контакта: `analysis_available: false`, `MANUAL_REVIEW_REQUIRED`. Карточка показывает empty консультации. Оценка ИИ всё равно возможна технически (есть sessionId).

Отдельного API «создать заявку вручную без сессии» нет.

### 7.6 Настройки админа, влияющие на консультации

Flags: consult_public, diagnosis_async, case_memory_semantic. Env LLM_*. Сценарии, справочники, память backfill. `LLM_ENABLED` выключает флаг через env mapping.

---

## 8. Жизненные циклы заявки и записи

### 8.1 Статусы заявки

```mermaid
stateDiagram-v2
  [*] --> NEW
  NEW --> IN_PROGRESS: сотрудник
  NEW --> CANCELLED: сотрудник
  IN_PROGRESS --> SCHEDULED: нужна живая запись
  IN_PROGRESS --> COMPLETED: сотрудник
  IN_PROGRESS --> CANCELLED: сотрудник
  SCHEDULED --> IN_PROGRESS: сотрудник
  SCHEDULED --> COMPLETED: сотрудник
  SCHEDULED --> CANCELLED: сотрудник
  CANCELLED --> NEW: сотрудник
  CANCELLED --> IN_PROGRESS: сотрудник
  COMPLETED --> [*]
```

COMPLETED терминален. Клиент статусы не меняет. Админ = те же права staff.

`firstResponseAt`: при уходе с NEW на любой не-NEW, при callOutcome, при первом сообщении staff. SLA: NEW или IN_PROGRESS, нет firstResponse, возраст > slaMinutes (5–120, default 15 из SiteSettings).

Конкурентность: одиночный PATCH `expectedVersion` → 409. Bulk status **без** version check: два сотрудника могут перетереть друг друга; логи пишутся с fromStatus, прочитанным до updateMany.

### 8.2 Статусы записи (отдельно)

PENDING → CONFIRMED / CANCELLED / (staff) ARRIVED, NO_SHOW. Перенос клиентом с CONFIRMED возвращает PENDING. Нет автомата «CONFIRMED ⇒ заявка SCHEDULED».

### 8.3 События из ТЗ

| Событие | Факт в коде |
|---------|-------------|
| Новая заявка | NEW, без менеджера (кроме convert), Telegram+SSE+outbox |
| Берёт ownership | assign-to-me / авто при первом PATCH |
| Звонок | tel: + callLog |
| Не дозвон | DID_NOT_REACH, SLA гасится firstResponseAt |
| Согласен на визит | AGREED (лог) + отдельно создать запись |
| Создание записи | staff POST PENDING, клиенту «предложено» |
| Подтверждение | staff CONFIRMED, клиенту «ждём вас» |
| Перенос клиентом | PATCH preferredAt, если CONFIRMED → PENDING, менеджер должен снова подтвердить |
| Отмена клиентом | CANCELLED записи; заявка живая |
| Приехал / не приехал | ARRIVED / NO_SHOW, без клиентского kind |
| Ремонт завершён / документы / оценка / complete | отдельные действия; порядок не принуждается, кроме оценки перед блоком работ в UI и THREAD_LOCK после COMPLETED |
| Сообщение после complete | 409 |
| Отмена заявки reopen | CANCELLED→NEW/IN_PROGRESS |
| COMPLETED reopen | нельзя |
| Двое правят карточку | 409 на PATCH; bulk без защиты |

### 8.4 Sequence: от заявки до выдачи (штатный)

```mermaid
sequenceDiagram
  participant C as Клиент или гость
  participant AI as Консультация
  participant SR as ServiceRequest
  participant M as Менеджер
  participant B as ServiceBooking
  participant D as Документы и feedback
  C->>AI: чат
  C->>SR: создать заявку
  SR-->>M: очередь SSE Telegram
  M->>SR: IN_PROGRESS plus звонок
  M->>B: слот PENDING
  M->>SR: SCHEDULED
  M->>B: CONFIRMED
  M->>D: вердикт работы файлы
  M->>SR: COMPLETED
  D-->>C: итог плюс файлы плюс книжка если авто
```

---

## 9. Зависимости кабинета клиента от менеджера

Маршруты: `/dashboard/client`, `/cases`, `/cases/:id`, `/bookings`, `/bookings/:id`, `/vehicles`, `/vehicles/:id`, `/profile`. Редиректы legacy requests→cases.

| Страница | От менеджера | От ИИ | От клиента | Общее | Приват менеджера | Read-only клиенту | Клиент меняет | Синхрон | Зависит от менеджера |
|----------|--------------|-------|------------|-------|------------------|-------------------|----------------|---------|----------------------|
| Обзор | статусы, firstResponse, сообщения unread, next booking | черновик консультации | профиль, гараж, alerts масла | Case glue | нет | много | нет статусов | refresh | сломается без SR/bookings API |
| Список обращений | статус, менеджер | диагноз | создание заявки | Case | staffNote в UI нет | статус | нет | GET lists | очередь менеджера = эти же SR |
| Деталь Case | сообщения staff, docs, feedback текстовый итог, записи | лента/диагноз/PDF | reply, бронь | да | callLog/staffNote не в UI | статус | messages если не locked | GET+POST | вкладки messages/progress |
| Записи | confirm/arrive/noshow/cancel/reschedule staff | — | create/cancel/reschedule | Booking | audit | статус после staff | да в рамках правил | PATCH | календарь |
| Гараж | vehicle из заявки, mileage bump, manager_feedback records | авто из extraction | CRUD авто, manual records, фото | vehicleId | — | manager records | manual only | GET vehicles/records | вкладка book досье |
| Книжка | upsertFromManagerFeedback | масло hint в consult из книжки | manual | records | — | manager_feedback | client_manual | после save feedback | прозрачность ремонта |
| Профиль | — | — | данные, 2FA, prefs | User | — | email login | да | PATCH me | колокол клиента |
| Уведомления | kinds от staff действий | — | prefs | Inbox | — | — | mark read, prefs | сразу create | сообщения/записи/доки |
| Consult | — | весь чат | ввод | session | similar cases | — | сообщения до complete | стрим | оценка менеджера на будущие few-shot |

После закрытия заявки клиент видит историю Case, диагноз, старые сообщения, итог, документы, запись. Нового сообщения нет.

Если редизайн уберёт загрузку документов, feedback works, follow-up или статусы — клиентский «Итог в сервисе», книжка, чат и календарь потеряют источник.

---

## 10. Кабинет администратора и контроль менеджера

| Возможность | Как меняет менеджера | Источник KPI/данных |
|-------------|----------------------|---------------------|
| Операции requests/bookings/clients/contacts | те же компоненты | те же API |
| Пользователи: роль, block | вход в зоны; blocked нельзя назначить | User |
| Сессии | выкинуть refresh | RefreshToken |
| Feature flags | consult/booking public, async diagnosis, semantic memory | FeatureFlag + env |
| Site settings slaMinutes | порог SLA, бейджи, job | configJson |
| serviceBays | ёмкость слотов | slotCapacity |
| ИИ сценарии/справочники | вопросы консультации | reference tables |
| ИИ память | similar-cases, промпт RAG | embeddings |
| ИИ feedback page | другой UI тех же ConsultationFeedback | analytics/ai-feedback |
| ИИ status/eval | модели, не UI менеджера напрямую | llmMetrics, eval |
| Интеграции CRUD | список enabled для «В учёт», jobs, conflicts | connections |
| Аудит админа | не действия менеджера кроме admin audit events | AdminAuditEvent |
| Аудит записи | только ADMIN GET | ServiceBookingAuditLog |
| Analytics KPI | воронка, менеджеры messages+active requests | counts sessions/requests/bookings/users/messages |
| Team activity | лента `GET /service-requests/activity` | mix статусов/сообщений |
| CMS сайт | бренд, часы записи, контент | не очередь |
| STAFF_2FA_REQUIRED | totpLock менеджера | env |

### 10.1 KPI — на что смотреть осторожно

`GET /analytics/manager-kpi`:

- `conversionConsultationToRequest = requestsTotal/consultationsTotal` за период — все заявки периода на все консультации периода, не «конверсия той же сессии».
- `conversionRequestToBooking = bookingsTotal/requestsTotal` — **все** записи периода, включая публичные без заявки, делённые на заявки. На демо за 7 дней: consultations=1, requests=1, bookings=0 при 22 заявках всего.
- `conversionCompleted` — COMPLETED / requests периода.
- `personal.activeRequests` — назначенные текущему user в NEW/IN_PROGRESS/SCHEDULED (без периода).
- `shift` — живые счётчики очереди (проверено API).

Админский `/analytics/kpi` — похожая воронка + разбивка по менеджерам (сообщения follow-up, active requests).

Misleading: смешение гостевых записей без заявок с конверсией заявок; период стола 7 дней vs полный backlog очереди.

---

## 11. Сквозные сценарии

Легенда шага: **полный** / **частичный** / **обрыв**.

### Сценарий A — гость, ИИ

Консультация **полный** → заявка guest **полный** → менеджер очередь SSE/Telegram **полный** → коммуникация: менеджер пишет, гость без кабинета **частичный** (тред есть, прочтение после аккаунта) → запись staff **полный** → визит статусы **полный** → работы/доки **полный** для файлов, книжка **обрыв** без clientId/vehicle → complete **полный** → клиентский доступ **обрыв** пока нет claim/attach.

### Сценарий B — зарегистрированный клиент, ИИ

Выбор авто **полный** → consult **полный** → заявка с vehicle **полный** → менеджер **полный** → ремонт+feedback **полный** → книжка **полный** при заполнении работ → документы notify если complete сначала или повторная загрузка после COMPLETED **частичный** (порядок важен) → кабинет итог **полный**.

### Сценарий C — форма сайта

POST contact **полный** → инбокс **полный** → ответ на сайте **обрыв** (нет reply) → convert **полный** (синтетический ИИ) → SSE created **обрыв** (polling) → дальше как гостевая заявка.

### Сценарий D — обычное ТО без ИИ

Публичная/кабинетная запись **полный** → календарь **полный** → заявки нет **обрыв очереди** → менеджер не ведёт карточку ИИ. Обход: консультация с плейбуком planned-maintenance или convert контакта. **Отдельного «создать заявку на ТО» у менеджера нет.** Staff booking требует уже существующую заявку.

### Сценарий E — переписка

Клиент POST **полный** → обнаружение менеджером **частичный** (нет колокола/email) → ответ **полный** → клиент inbox+каналы **полный** если prefs. После COMPLETED **обрыв**.

### Сценарий F — прозрачное завершение

Вердикт **полный** → работы **полный** (UI требует вердикт) → документы **полный** → complete **полный** → клиент итог **полный** для текста; notify файлов **частичный** (нужен COMPLETED на момент upload); книжка **частичный** (нужны client+vehicle). actualCause клиенту в UI **нет**.

### Сценарий G — повторный клиент

Досье **полный** для зарегистрированного (включая книжку) → новая консультация/заявка **полный**. Гость по телефону: досье без книжки **частичный**.

### Сценарий H — гость становится клиентом

Claim после login/verify **полный** для сессии и SR этой сессии. Register submit **не** claim. Гостевая **запись** claim не трогает. Менеджер attach по телефону **полный** для SR+SB+CS с этим guestPhone. Документы гостевой заявки станут видны после clientId.

### Сценарий I — качество ИИ

Оценка **полный** → аналитика **полный** → few-shot **частичный** (флаг env, узкий формат) → embeddings **не меняются** → будущее поведение модели **слабое**. Память кейсов от диагноза, не от вердикта.

### Сценарий J — внешняя система

Авто outbox `request.created` при создании/convert; `request.updated` при одиночной смене статуса. Ручной export/retry/bulk export **полный**. Админ jobs/conflicts **полный**. Bulk status **без** outbox **частичный**. Сообщения, доки, feedback **не** в outbox. Входящие webhook админские. Документы из CRM **не** импортируются.

---

## 12. Реестр сохранения функций

Классификация: CCust=critical customer, CMgr=critical manager, Cross=cross-role, Transp=transparency, Comm=communication, Data=integrity, AI, Admin, Sec, Ext, Conv=convenience, Pres=presentation, Inc=incomplete.

| ID | Функция | Поведение сейчас | Зависимости | Ценность | Если убрать | Регресс | UI-only безопасен? |
|----|---------|------------------|-------------|----------|-------------|---------|--------------------|
| MF-001 | Очередь+фильтры+URL | список заявок staff | list.ts | CMgr Cross | потеря смены | admin operations | нет, контракт query |
| MF-002 | Канбан+DnD | колонки статусов | board+PATCH | CMgr | дубль списка | статусы | UI при сохранении PATCH |
| MF-003 | Машина статусов | запрет произвольных | requestStatus.ts FE+BE | Data CMgr | порча данных как до M-спринтов | клиент Case | нет |
| MF-004 | SCHEDULED требует booking | 400 BOOKING_REQUIRED | bookings | Data | ложные «запланированы» | календарь | нет |
| MF-005 | expectedVersion 409 | конфликт | mutate | Data | тихие overwrite | — | нет |
| MF-006 | Назначение менеджера | assign APIs | User roles | CMgr Admin | никто не владеет | picker | нет |
| MF-007 | SLA 15 мин + job + бейдж | firstResponseAt | site settings | CMgr Admin | пропуск горящих | Telegram | нет |
| MF-008 | Стол внимания | агрегация NEW/SLA/stale/feedback/contacts/CRM fail | kpi.shift | CMgr | слепая смена | — | UI если те же API |
| MF-009 | tel+copy phone | deeplink | — | CMgr Conv | медленнее смена | — | да |
| MF-010 | callLog | 3 исхода | PATCH | CMgr Data | нет следа звонка | — | нет |
| MF-011 | staffNote | blur save | PATCH | CMgr | потеря контекста смены | API leak клиенту | нет |
| MF-012 | Follow-up чат | тред+вложения | messages | CCust CMgr Comm Cross | нет прозрачности | inbox клиента | нет |
| MF-013 | Шаблоны сообщений | 5 штук FE | — | Conv | медленнее ответы | — | да |
| MF-014 | THREAD_LOCKED | 409 на close | status | Data Comm | спам в закрытые | клиент UI | нет |
| MF-015 | Read receipts | deliveryStatus | readAt fields | Conv Comm | — | — | нет |
| MF-016 | AssignBookingDrawer | staff slot | POST bookings | CMgr CCust Cross | нет визита из карточки | календарь notify | нет |
| MF-017 | Календарь day/week/list | все SB | listStaffBookings cursor | CMgr | потеря визитов без заявок | admin bookings | нет |
| MF-018 | Статусы визита | confirm/arrive/noshow/cancel | PATCH bookings | CCust Cross | клиент не знает приём | notify kinds | нет |
| MF-019 | Аудит визита | только ADMIN | audit log | Admin Sec | — | calendar showAudit | нет |
| MF-020 | Клиенты+досье | CRM-lite | dossiers | CMgr Cross | нет истории | attach | нет |
| MF-021 | Attach guest | phone match | updateMany | Data CCust | история не в кабинете | claim | нет |
| MF-022 | Контакты сайта | inbox+convert | contact | CMgr Cross | потеря лидов | синтетическая сессия | нет |
| MF-023 | Convert→SR | MANUAL_REVIEW session | unique sessionId | Data | нельзя без сессии | ИИ empty | нет |
| MF-024 | Оценка ИИ | 3 вердикта | ConsultationFeedback | AI Admin Transp | нет качества | few-shot, KPI | нет |
| MF-025 | Работы/сумма/ЗН/дата | panel works | тот же upsert | Transp CCust | пустой итог | книжка | нет |
| MF-026 | Пробег/категория | side-channel record | VehicleServiceRecord | Transp Inc | нет в Feedback | гараж | нет |
| MF-027 | Документы 5 kinds | upload/list/get/delete | completion docs | Transp CCust | нет выдачи | notify COMPLETED | нет |
| MF-028 | Лимиты файлов | 8МБ/12 и 4МБ/5 | storage libs | Sec | — | — | нет |
| MF-029 | Similar cases | RAG staff | flag | AI Conv | — | memory admin | нет |
| MF-030 | Чек-лист мастер | local checkboxes | — | Conv Pres Inc | только UX | не сервер | да |
| MF-031 | CRM экспорт | manual+auto created/updated | outbox | Ext | разрыв учёта | admin jobs | нет |
| MF-032 | Bulk export/status/assign | очередь | bulk APIs | CMgr | — | outbox gap | нет |
| MF-033 | SSE | invalidate | liveEvents Redis | CMgr | только polling | admin too | нет |
| MF-034 | Command palette | Ctrl+K | — | Conv | — | admin items | да пути |
| MF-035 | Help+onboarding | guide | localStorage | Conv | — | — | да |
| MF-036 | Bottom nav | 4 таба+Ещё | — | CMgr | мобилка | — | да при тех же URL |
| MF-037 | InboxBell | list/mark | InboxNotification | Conv Inc для staff | клиент критичен | seed manager | нет для клиента |
| MF-038 | Профиль+TOTP | shared page | users/security | Sec | lockout | totpLock | нет |
| MF-039 | PDF заявки | GET pdf | pdfkit | Transp Conv | — | клиент кнопка | нет |
| MF-040 | KPI воронка стола | 7 дней | manager-kpi | Pres Admin | ложные выводы если принять за истину смены | analytics | нет формул |
| MF-041 | Prefill consult из контакта | navigate /consult | — | Conv | — | consult_public | да |
| MF-042 | i18n ru/en хрома | header | — | Pres | — | — | да |
| MF-043 | Feature flags | admin | registry | Admin | закрыть публичку | менеджер similar/async | нет |
| MF-044 | Claim гостя | login/verify | sessions.claim | CCust Data | потеря истории | attach | нет |
| MF-045 | Книжка manager_feedback | upsert | serviceRecords | Transp Cross | рассинхрон с «итог» | масло в ИИ | нет |
| MF-046 | Telegram алерты смены | env chats | Notification table | CMgr Ext | если нет — только UI | SLA job | нет |
| MF-047 | Настройки notify клиента | prefs | clientNotify | Comm CCust | спам/тишина | kinds map | нет |
| MF-048 | Не создавать ERP-сущности | нет склада | продукт | Admin | редизайн не должен обещать склад | — | — |
| MF-049 | adminZone paths | managerZonePaths | Cross | админ в чужой навбар | dashboardPaths redirect | нет |
| MF-050 | Гостевая запись без заявки | календарь only | Inc Cross | путаница с очередью | сценарий D | нет |

Не удалять функцию только из-за сложности UI. Особенно MF-003, 004, 012, 016, 022, 027, 044, 045, 049.

---

## 13. Техническая карта

### 13.1 Маршруты frontend менеджера

`/dashboard/manager`, `/requests`, `/requests/:requestId`, `/calendar`, `/clients`, `/contacts`, `/ai-quality`, `/help`, `/profile`. Legacy `/dashboards/manager.html`.

Админ-операции: см. §3.1. Пульт `/dashboard/admin` и зоны team/ai/site/integrations/security — не менеджер, но потребляют те же сущности.

Клиент: `/dashboard/client` и дочерние; `/consult`, `/booking` публичные.

### 13.2 Ключевые frontend-файлы

Страницы: `frontend/src/pages/manager/*.tsx`.  
Компоненты: `components/manager/*`, `components/requests/*`, `components/messages/FollowUpChatPanel.tsx`, `components/console/Manager*.tsx`, `components/notifications/InboxBell.tsx`, `components/client/CaseCompletionPanel.tsx`.  
Конфиг: `config/managerPaths.ts`, `dashboardNav.ts`, `dashboardPaths.ts`, `app/router.tsx`.  
Хуки: `useManagerRequestDetail.ts`, `hooks/useManagerLiveEvents.ts`, `useManagerNavBadges.ts`, `useCommandPalette.ts`.  
API: `frontend/src/api/dashboard/*.ts`, `notifications.ts`, `vehicles.ts`, `serviceRecords.ts`.

### 13.3 Backend-модули и префиксы `/api`

| Префикс | Модуль |
|---------|--------|
| `/service-requests` | serviceRequests |
| `/service-requests/:id/messages` | requestMessages |
| `/bookings` | bookings |
| `/contact` | contact |
| `/consultations` | consultations |
| `/manager` | integrationsManagerRouter |
| `/analytics` | analytics |
| `/users` | users + inbox |
| `/vehicles`, service-records | vehicles, serviceRecords |
| `/admin` | admin, integrations admin, flags |
| `/content` | сайт, публичные flags |
| `/auth` | auth |
| `/webhooks` | inbound CRM |

### 13.4 Prisma (ядро связей)

User 1—N ServiceRequest (client / assignedManager)  
ServiceRequest 1—1 ConsultationSession  
ServiceRequest 1—N FollowUpMessage 1—N Attachment  
ServiceRequest 1—N CompletionDocument  
ServiceRequest 1—N ServiceBooking  
ServiceRequest 1—N StatusLog  
ConsultationSession 1—1 Extracted, Feedback, Embedding, DiagnosisJob  
ConsultationFeedback 1—N VehicleServiceRecord  
ClientVehicle 1—N records, bookings, sessions, requests  
ContactSubmission.convertedRequestId → Request  
InboxNotification → User  
IntegrationOutboxEvent / Job / Connection  

### 13.5 Workers

`backend/src/runtime/backgroundJobs.ts`: diagnosis worker, SLA 60с, reminders 5мин, guest TTL 1ч, outbox 3с.  
SSE: `lib/liveEvents.ts` Redis `manager-live`.  
Файлы: completion-documents, request-messages.  
Интеграции: 12 провайдеров enum, адаптеры amo/Bitrix/YClients/МойСклад/MegaPlan/generic REST/webhook/file.

### 13.6 RBAC кратко

CLIENT: свои SR, bookings, vehicles, consult own/guest token, messages own, docs own, не admin, не manager routes UI.  
MANAGER+ADMIN: staff APIs очереди.  
ADMIN only: `/api/admin/*`, booking audit service, flags PATCH, CMS, users roles.

### 13.7 Диаграммы

#### Архитектура продукта

См. §1.2.

#### Зависимости фич менеджера

```mermaid
flowchart LR
  Desk[Стол] --> Queue[Очередь]
  Queue --> Card[Карточка]
  Card --> Chat[Переписка]
  Card --> AI[Диалог ИИ]
  Card --> Works[Работы и доки]
  Card --> Cal[Календарь]
  Card --> CRMExp[Экспорт CRM]
  Contacts[Контакты сайта] --> Card
  Clients[Досье] --> Card
  Clients --> Cal
  AIQ[Качество ИИ] --> Card
  Desk --> Contacts
  Desk --> Cal
  Desk --> AIQ
```

#### Кросс-ролевой поток данных

```mermaid
flowchart TB
  G[Гость] -->|consult booking contact| PUB[Публичка]
  PUB -->|SR SB CS Contact| DB[(Postgres)]
  DB --> M[Менеджер]
  M -->|status messages docs feedback booking| DB
  DB --> CL[Клиент Case гараж inbox]
  DB --> AD[Админ KPI jobs CMS]
  M -->|export| EXT[CRM]
  AD -->|flags sla bays scenarios| PUB
  AD -->|flags sla| M
```

#### Жизненный цикл заявки — §8.1. Записи — §8.2. Документов — §4.2. Сообщений — §5.5–5.6.

#### Feedback ИИ

```mermaid
sequenceDiagram
  participant M as Менеджер
  participant API as PUT feedback
  participant FB as ConsultationFeedback
  participant SR as VehicleServiceRecord
  participant FS as fewShotCache
  participant LLM as generate.ts prompts
  M->>API: verdict plus works plus money
  API->>FB: upsert by sessionId
  API->>FS: clear
  opt vehicle and client and works or money or date or order
    API->>SR: upsert source manager_feedback
  end
  LLM->>FS: getConfirmedFewShotExamples
  Note over LLM: embeddings not updated
```

#### Связи БД (ядро)

```mermaid
erDiagram
  User ||--o{ ServiceRequest : client
  User ||--o{ ServiceRequest : assigned
  ConsultationSession ||--|| ServiceRequest : has
  ConsultationSession ||--o| ExtractedDiagnosticData : extracted
  ConsultationSession ||--o| ConsultationFeedback : feedback
  ServiceRequest ||--o{ RequestFollowUpMessage : messages
  ServiceRequest ||--o{ ServiceRequestCompletionDocument : docs
  ServiceRequest ||--o{ ServiceBooking : bookings
  ClientVehicle ||--o{ VehicleServiceRecord : book
  ConsultationFeedback ||--o{ VehicleServiceRecord : from_feedback
  ContactSubmission }o--o| ServiceRequest : converted
```

---

## 14. Подтверждённые расхождения и ограничения

1. **COMPLETED терминален**, CANCELLED можно открыть. Аудит 16.08 про «любой статус в любой» **устарел**.
2. **Bulk status** без outbox, без firstResponseAt, без optimistic lock.
3. **Convert контакта** без `publishManagerEvent`.
4. **staffNote/callLog/actualCause/verdict** в JSON `GET` детали клиенту; UI клиента показывает только текстовый итог работ.
5. **Пробег ремонта** не в Feedback-таблице.
6. **Чек-лист мастера** не персистится.
7. **Delete документа** не удаляет файл.
8. **Notify документов** только при upload на уже COMPLETED.
9. **THREAD_LOCKED** после complete — нет досылки «ещё вопрос».
10. **Гостевая запись ≠ заявка**; нет UI привязки существующей SB к SR.
11. **Нет ручного создания заявки** без сессии.
12. **Книжка гостевого досье** всегда `[]`.
13. **Booking audit**: роутер MANAGER, сервис ADMIN.
14. **Inbox менеджера** не операционный (сид).
15. **Сообщение клиента** не создаёт Telegram/email менеджеру.
16. **Few-shot ≠ обучение**; embeddings от диагноза, не от вердикта.
17. **KPI конверсий** смешивают периоды и записи без заявок.
18. **Автоназначение** только при PATCH/первом сообщении staff, не при создании из консультации.
19. **Публичный `/booking` с календаря** больше не основной путь создания (аудит 16.08 устарел для кнопки календаря); command palette `?create=1` открывает staff drawer.
20. **listClients** грузит всех клиентов в память.
21. **Source=contact** в очереди — до 500 id.
22. **Календарь** до 2000 записей (20×100 курсор), не бесконечный.
23. **Стол** pageSize 40 на фильтр — не вся база.
24. **Два Notification-мира**: legacy Telegram `Notification` vs `InboxNotification`.
25. **Регистрация не claim-ит** до verify/login.
26. **ARRIVED/NO_SHOW** без клиентского notification kind.
27. **Отмена записи не отменяет заявку** и наоборот.
28. **Интеграции** не синкают документы и сообщения.
29. **Похожие кейсы** только staff.
30. **ConsultationReport** без клиентского списка.
31. **Профиль менеджера** без prefs уведомлений — даже если появится операционный inbox.
32. Общий **adminZone** — редизайн менеджера ломает админ-операции.

---

## 15. Runtime-проверка 30.11.2026

Стек Docker `healthy`: backend, frontend, db, pgbouncer, redis, worker, mailpit.  
`GET /` frontend 200, `/api/health` `{"status":"ok"}`.  
Публичка `/login`, `/consult`, `/booking`, `/about` → 200.  
`/api/content/feature-flags`: `consult_public=true`, `booking_public=true`.  
Site-settings ключи включают `slaMinutes`, `serviceBays`, бренд, legal.

Read-only сессии demo-ролей (пароли не публикуются):

| Роль | Результат |
|------|-----------|
| MANAGER | `/users/me` 200; очередь total=22; board 5 колонок; clients total=15; contacts total=11; bookings список; manager-kpi 200 (personal.activeRequests=11; funnel 7д consultations=1, requests=1, bookings=0); ai-feedback 200; manager/integrations length=2; inbox unread из сида; similar-cases items=3 на sample request |
| CLIENT | summary 200 (activeCases, unread, garage fields); свои SR total=8; notifications; prefs с channels; list/get messages и completion-documents 200 |
| ADMINISTRATOR | `/analytics/kpi` 200; `/admin/feature-flags` 200; `/admin/integrations` 200; `/admin/users` 200 |

Не делалось: мутации, загрузка файлов, смена статусов, браузерные клики, Playwright.  
`/dashboard/manager` без cookie даёт 200 SPA — редирект на клиенте, не 401 HTML.

Инструменты: чтение репозитория, grep, три explore-агента, curl/API. Browser MCP **недоступен**. Тесты страниц менеджера на диске есть (`ManagerRequestsPage.test.tsx`, `ManagerWorkDeskPage.test.tsx`, `ManagerRequestDetailPage.test.tsx`) — в этой сессии **не запускались**.

---

## 16. Указатель исходников

**Frontend менеджер:**  
`frontend/src/pages/manager/ManagerWorkDeskPage.tsx`  
`ManagerRequestsPage.tsx`  
`ManagerRequestDetailPage.tsx`  
`useManagerRequestDetail.ts`  
`ManagerRequestChrome.tsx`  
`ManagerRequestPanels.tsx`  
`ManagerRequestHistoryTab.tsx`  
`ManagerRequestExportModal.tsx`  
`ManagerCalendarPage.tsx`  
`ManagerClientsPage.tsx`  
`ManagerContactsPage.tsx`  
`ManagerAiQualityPage.tsx`  
`ManagerHelpPage.tsx`  
`frontend/src/pages/dashboards/ProfilePage.tsx`  
`frontend/src/app/router.tsx`  
`frontend/src/config/managerPaths.ts`  
`frontend/src/config/dashboardNav.ts`  
`frontend/src/config/dashboardPaths.ts`

**Компоненты:**  
`components/manager/*`  
`components/requests/PriorityQueueList.tsx`  
`ManagerKanban.tsx`  
`BookingDrawer.tsx`  
`AssignBookingDrawer.tsx`  
`RequestCompletionDocumentsPanel.tsx`  
`ConsultationFeedbackPanel.tsx`  
`SimilarCasesPanel.tsx`  
`FollowUpChatPanel`  
`MasterChecksChecklist.tsx`  
`CaseCompletionPanel.tsx`  
`InboxBell.tsx`  
`layout/dashboard/DashboardShell.tsx`

**Backend:**  
`backend/prisma/schema.prisma`  
`backend/src/routes/api.ts`  
`modules/serviceRequests/**`  
`modules/requestMessages/**`  
`modules/completionDocuments/completionDocuments.service.ts`  
`lib/completionDocumentStorage.ts`  
`lib/requestMessageAttachments.ts`  
`lib/requestStatus.ts`  
`lib/requestSla.ts`  
`modules/bookings/**`  
`modules/contact/**`  
`modules/consultations/**`  
`services/consultationFeedback.service.ts`  
`services/caseMemory.service.ts`  
`modules/serviceRecords/serviceRecords.service.ts`  
`modules/notifications/clientNotify.service.ts`  
`modules/notifications/telegram.service.ts`  
`modules/notifications/inbox.service.ts`  
`modules/integrations/**`  
`modules/analytics/**`  
`modules/featureFlags/featureFlags.registry.ts`  
`jobs/*.ts`  
`runtime/backgroundJobs.ts`  
`lib/liveEvents.ts`

**Клиент / сайт:**  
`pages/dashboards/client/*`  
`pages/public/ConsultPage.tsx`  
`BookingPage.tsx`  
`AboutPage.tsx`  
`features/client-cases/*`

---

## 17. Непроверенное и открытые вопросы

1. Фактическое содержимое Telegram на демо (бот может быть не сконфигурирован; таблица `Notification` всё равно пишется, при отсутствии токена статус помечается SENT — см. `telegram.service.ts`).
2. Реальная доставка SMS/SMTP на этом хосте (Mailpit есть; внешний SMS не проверялся).
3. Поведение адаптеров CRM на живых credentials — проверялись только список подключений length=2 и GET статуса заявки `links/jobs`.
4. Асинхронный диагноз (`diagnosis_async` default off) на этом стенде не гонялся.
5. Точный UX канбана и таббара на ширине ≤920px — только код, не браузер.
6. Содержимое seed-inbox менеджера (kinds/href) — файл `demoStaffInbox.js`, не live.
7. Покрывают ли e2e Playwright полный цикл «взял→позвонил→записал→оценил» — в аудите 16.08 указано отсутствие; в этой сессии тесты не запускались.
8. Политика хранения orphan-файлов на диске в backup/rotate.
9. Показывает ли клиентский UI поле `assignedManager` (в serialize есть) — деталь Case не разбиралась построчно на каждый виджет.
10. `listSessionsForStaff` (`GET /consultations/staff`) существует; отдельной страницы менеджера «все консультации» нет — используется только косвенно?

---

## 18. Краткое резюме для редизайна

Кабинет менеджера — это **рабочее место приёмщика смены**, а не облегчённая админка. Он замыкает три входа (ИИ-чат, форма сайта, запись на слот) на одну операционную петлю: увидеть обращение → назначить себя → связаться → поставить визит → переписываться → зафиксировать факт ремонта и файлы → оценить ИИ → закрыть заявку → при необходимости отдать строку во внешний учёт.

Связи, которые нельзя потерять при смене вёрстки:

- Те же страницы живут в **зоне администратора** (`adminZone`).
- Клиентский Case, книжка, календарь и inbox **питаются** статусами, сообщениями, feedback и файлами менеджера.
- Заявка **не существует** без консультационной сессии (живой или синтетической).
- Запись и заявка — **две машины состояний**.
- Прозрачность для клиента = текст работ + файлы + книжка при привязанном авто; это не склад и не 1С.
- ИИ для менеджера — бриф, похожие кейсы и оценка; оценка почти не учит модель.
- Коммуникация с человеком ≠ чат с ассистентом; после COMPLETED человеческий тред закрыт.
- Гость виден в очереди, но **не** в кабинете, пока claim/attach.

Редизайн UI безопасен только если сохраняются URL-контракты фильтров, вкладки карточки, bulk-действия, `tel:`/копирование, загрузка пяти видов документов, машина статусов, staff-запись из карточки, convert контакта и общие компоненты с админом. Любое «упрощение» без тех же API-действий будет потерей функции, а не косметикой.
