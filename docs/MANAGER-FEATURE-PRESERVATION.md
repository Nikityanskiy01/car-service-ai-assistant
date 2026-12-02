# Реестр сохранения MF-001–MF-050

Статусы проверки: **код** — сверено по исходникам после правки; **тип** — `tsc` frontend и backend прошёл; **vitest** — прошёл указанный тест; **рантайм** — живой стек после пересборки, если она успешна; **не прогнано** — сценарий в браузере или e2e не выполнялся.

| ID | Было | Стало | Файлы | Проверка |
|----|------|-------|-------|----------|
| MF-001 | Очередь и URL-фильтры | Сохранены, подпись «Заявки» | `ManagerRequestsPage.tsx`, `list.ts` | код |
| MF-002 | Канбан и DnD | Сохранены | `ManagerKanban.tsx` | код |
| MF-003 | Машина статусов | Сохранена | `requestStatus.ts` | vitest `requestStatus.test.ts` |
| MF-004 | SCHEDULED только с записью | Сохранено, в том числе в bulk | `mutate.ts` | код |
| MF-005 | expectedVersion | Одиночный PATCH и каждая строка bulk | `mutate.ts` | код |
| MF-006 | Назначение | Сохранено, плюс inbox другому менеджеру | `mutate.ts`, `staffNotify.service.ts` | код |
| MF-007 | SLA | Сохранён, плюс inbox | `slaEscalation.job.ts` | код |
| MF-008 | Стол внимания | Сохранён | `ManagerWorkDeskPage.tsx` | код, визуал не прогнан |
| MF-009 | tel и копирование | Сохранены | очередь, карточка, клиенты | код |
| MF-010 | callLog | Сохранён для staff, скрыт у CLIENT | `serialize.ts` | unit-тест написан, jest на хосте не стартовал |
| MF-011 | staffNote | Сохранена для staff, скрыта у CLIENT | `serialize.ts` | то же |
| MF-012 | Follow-up | Сохранён, добавлен центр переписки на тех же сообщениях | `conversations.ts`, `ManagerConversationsPage.tsx` | код |
| MF-013 | Шаблоны | Сохранены | `messageTemplates.ts` | код |
| MF-014 | THREAD_LOCKED | Сохранён | `requestMessages.service.ts` | код |
| MF-015 | Read receipts | Общий staff timestamp сохранён | `requestMessages.service.ts` | код |
| MF-016 | Запись из заявки | Сохранена, опция «сразу запланировать» | `staffBooking.service.ts` | код |
| MF-017 | Календарь | Сохранён | `ManagerCalendarPage.tsx` | код |
| MF-018 | Статусы визита | Сохранены | `bookings.service.ts` | код |
| MF-019 | Аудит визита только ADMIN | Сохранён | `bookings.service.ts` | код |
| MF-020 | Досье | Сохранено | `dossiers.ts` | код |
| MF-021 | Attach гостя | Только при подтверждённом телефоне кабинета | `dossiers.ts` | код |
| MF-022 | Контакты сайта | Сохранены, подпись «Входящие с сайта», SSE при конвертации | `contact.service.ts` | код |
| MF-023 | Convert без живого ИИ | Сохранён, исключён из точности | `consultationFeedback.service.ts` | код |
| MF-024 | Оценка ИИ | Сохранена, не обязательна для итога ремонта | `consultationFeedback.service.ts` | vitest payload |
| MF-025 | Работы, сумма, ЗН, дата | Можно сохранить без вердикта | payload + feedback schema | vitest |
| MF-026 | Пробег и категория | По-прежнему в книжке, не в колонке feedback | `serviceRecords.service.ts` | код |
| MF-027 | Пять видов документов | Сохранены | `completionDocumentStorage.ts` | код |
| MF-028 | Лимиты файлов | Сохранены, удаление чистит диск | `completionDocuments.service.ts` | код |
| MF-029 | Похожие кейсы staff | Сохранены | `read.ts` | код |
| MF-030 | Чек-лист только на экране | Сохранён как локальный | `MasterChecksChecklist.tsx` | код |
| MF-031 | CRM | Сохранён; bulk статуса тоже пишет outbox | `mutate.ts` | код |
| MF-032 | Bulk | Сохранён, ошибки по строкам | `mutate.ts` | код |
| MF-033 | SSE | Сохранён, convert публикует created | `contact.service.ts` | код |
| MF-034 | Ctrl+K | Сохранён, пункт переписки из nav | `useCommandPalette.ts` | код |
| MF-035 | Справка | Сохранена; автотур отключён | `DashboardShell.tsx` | код |
| MF-036 | Нижняя навигация | Стол, заявки, переписка, календарь; остальное в «Ещё» | `ManagerBottomNav.tsx` | код |
| MF-037 | Колокол | Живые события менеджера в тот же inbox | `staffNotify.service.ts` | код |
| MF-038 | Профиль и TOTP | Сохранены | `ProfilePage.tsx` | код |
| MF-039 | PDF заявки | Сохранён, staff-полей в PDF не было | `serviceRequestPdf.ts` | код |
| MF-040 | KPI воронки | Формулы не менялись | `analytics.service.ts` | код |
| MF-041 | Prefill consult из контакта | Сохранён | `ManagerContactsPage.tsx` | код |
| MF-042 | ru/en хрома | Ключи переписки добавлены | `messages.ts` | код |
| MF-043 | Feature flags | Не менялись | registry | код |
| MF-044 | Claim по токену | Сохранён | `sessions.ts` | код |
| MF-045 | Книжка manager_feedback | Сохранена, без дубля по feedback id | `serviceRecords.service.ts` | код |
| MF-046 | Telegram смены | Сохранён | `telegram.service.ts` | код |
| MF-047 | Настройки клиента | Сохранены; добавлен kind REQUEST_COMPLETED | `clientNotify.service.ts` | код |
| MF-048 | Не ERP | Склад и оплаты не добавлялись | — | код |
| MF-049 | adminZone | Сохранён, добавлен маршрут переписки | `managerPaths.ts`, `router.tsx` | код |
| MF-050 | Запись без заявки | Календарь сохранён; появилась явная связь `link-request` | `bookings.service.ts` | код |

Кросс-роли: клиент читает урезанный DTO и по-прежнему видит итог ремонта и файлы. Админ открывает те же операционные страницы, включая новую переписку.
