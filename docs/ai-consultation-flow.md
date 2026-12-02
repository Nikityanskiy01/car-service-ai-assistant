# Как работает ИИ-консультация

Актуально на **16 августа 2026**. Это не свободный чат-бот: сценарий вопросов ведёт код, нейросеть вызывается только чтобы **извлечь поля** и **собрать диагноз**. Если модель недоступна, сессия не падает — остаётся разбор по правилам и плейбукам мастера.

Краткий обзор — в [architecture.md](./architecture.md) и [FEATURES-AND-STACK.md](./FEATURES-AND-STACK.md) §6. Запуск моделей — в [ONBOARDING.md](./ONBOARDING.md) §7.

---

## Кто чем рулит

| Слой | Что делает | Кто |
|------|------------|-----|
| Сценарий | Следующий вопрос, полнота данных, этапы | Код (`consultationFlow`) |
| Extraction | Марка, модель, год, пробег, симптомы, условия, OBD | Правила → при необходимости LLM |
| Intent | Неисправность vs плановое ТО | Правила (маркеры в тексте) |
| Diagnosis | Причины, проверки, срочность, цена, summary | Правила + плейбук + LLM + merge |
| Память | Похожие кейсы в промпт | pgvector / лексика |
| Vision | Описание фото | Отдельная модель; на облаке с `PII=false` не уходит |

LLM **не выбирает** следующий вопрос. Оркестратор `buildConsultationState` явно держит сценарий у себя.

---

## Состояние на демо

Демо-хост `autoservice-demo.zernov.online` (конфиг `backend/.env` + `docker-compose.yml`):

| Параметр | Значение |
|----------|----------|
| Провайдер | OpenAI-compatible (`LLM_PROVIDER=openai`) |
| Шлюз | VseLLM (`https://api.vsellm.ru/v1`) |
| Модель extraction / diagnosis | `google/gemini-3.5-flash` |
| `LLM_ENABLED` | `true` |
| Fallback на Ollama | выключен |
| Async-диагноз (`DIAGNOSIS_ASYNC_ENABLED`) | `false` — ответ в том же SSE |
| `LLM_CLOUD_PII_ALLOWED` | `false` — PII в промпте затирается, облачный vision не вызывается |

Промпты: `PROMPT_VERSION = consultation-prompts.v2` (`backend/src/prompts/consultationPrompts.ts`).

---

## Поток от клика до ответа

```mermaid
flowchart TB
  UI["Чат на /consult"] --> SSE["POST /messages/stream"]
  SSE --> MSG["postMessage"]
  MSG --> HIST{"Вопрос про историю масла/ТО?"}
  HIST -->|да, есть книжка| HISTANS["Ответ из сервисной книжки, LLM не зовём"]
  HIST -->|нет| FLOW["buildConsultationState"]
  FLOW --> EXT["extractConsultationData"]
  EXT --> RULES["Regex / правила"]
  RULES --> SKIP{"Правила уже поняли?"}
  SKIP -->|да| MERGE["merge полей"]
  SKIP -->|нет| LLMEXT["Лёгкая LLM + JSON schema"]
  LLMEXT --> MERGE
  MERGE --> INTENT["intent: diagnostic / service"]
  INTENT --> MISS{"Все обязательные поля есть?"}
  MISS -->|нет| Q["Следующий вопрос из сценария"]
  MISS -->|да| DIAG["generateDiagnosis"]
  DIAG --> PRE["preAnalyze + playbook"]
  PRE --> CACHE{"Кэш диагноза?"}
  CACHE -->|hit| OUT["Ответ в чат"]
  CACHE -->|miss| CTX["кейсы + few-shot + OBD + фото"]
  CTX --> LLMD["Тяжёлая LLM JSON"]
  LLMD --> MERGE2["merge rule-based + LLM"]
  MERGE2 --> QA{"Качество ок?"}
  QA -->|нет| RETRY["Повтор с замечаниями"]
  QA -->|да| OUT
  RETRY --> OUT
  LLMD -.->|ошибка| FB["Плейбук-fallback"]
  FB --> OUT
```

---

## 1. Клиент пишет в чат

Публичный экран `/consult`. Фронт (`useConsultChat` + `useConsultationStream`) шлёт не обычный REST, а **SSE**:

```
POST /api/consultations/:sessionId/messages/stream
```

События — этапы пайплайна (`thinking` → `extracting` → `extracted` → `diagnosing` → `done`), **не** поток токенов. Сам вызов LLM идёт с `stream: false`. Nginx для `/api/` отдаёт с `proxy_buffering off` и `X-Accel-Buffering: no`.

Сессию создаёт `POST /api/consultations` (клиент или гость с `guestToken`). На сообщениях: JWT или гостевой токен, CSRF, rate limit LLM, квота гостя, PoW/abuse challenge.

Код: `frontend/src/features/consultations/consultPage/useConsultChat.ts`, `backend/src/modules/consultations/consultations.stream.routes.ts`, `…/service/messages.ts`.

---

## 2. Обход нейросети: сервисная книжка

Если клиент спрашивает «когда менял масло / пора ли ТО» и в гараже есть записи, отвечает `serviceHistoryLookup.service.ts`. Это расчёт по интервалам обслуживания, не модель. Стадия `SERVICE_HISTORY`.

---

## 3. Extraction: сначала правила, потом модель

Оркестратор: `backend/src/services/consultationFlowService.ts` → `consultationFlow/extract/*`.

Каждое сообщение разбирается так:

1. Regex и правила вытаскивают марку, год, пробег, OBD, короткие ответы («всегда», «120 тыс»).
2. LLM **пропускается**, если сообщение простое (год, пробег, «постоянно») или правила уже закрыли ≥2 поля (`shouldSkipLlmExtraction`). Принудительно включить модель: `LLM_FORCE_EXTRACTION=true`.
3. Иначе вызывается extraction-модель (`LLM_EXTRACTION_MODEL` или `LLM_MODEL`) с JSON-схемой:

   `car_make`, `car_model`, `year`, `mileage`, `symptoms`, `conditions`, `urgency_signs`, `obd_codes`.

   Температура `0`, таймаут 45 с, `num_ctx` 2048. Если модель упала — остаются правила.

Поля копятся в `ExtractedDiagnosticData` и мержатся с уже известным. Нейросеть не перетирает «плановое ТО», если правила уже поняли intent `service`.

Текст клиента в промпт кладётся между маркерами `<<<CLIENT_MESSAGE>>>` / `<<<END_CLIENT_MESSAGE>>>`; системный промпт запрещает jailbreak и просит только JSON.

### Обязательный минимум

| Intent | Поля |
|--------|------|
| Всегда | марка, модель, симптомы |
| Плановое ТО (`service`) | этого достаточно |
| Диагностика | ещё условия («на холодную», «при торможении»…) |
| Двигатель | ещё пробег |
| Критическая безопасность | сразу в диагноз (провал педали, запах бензина, дым из-под капота) |

Intent считает `consultationIntent.service.ts` по маркерам: «стук / не заводится / троит» → `diagnostic`; «замена масла / ТО / шиномонтаж» → `service`. Диагностические маркеры побеждают.

Вопросы идут по скрипту (`questions.ts`): марка → модель → симптом → пробег → условия. Одно поле спрашивают максимум **3 раза**, потом пропускают. LLM в выборе вопроса не участвует.

---

## 4. Диагноз — когда поля собраны

На демо `DIAGNOSIS_ASYNC_ENABLED=false`, поэтому диагноз считается **синхронно в том же SSE**. Если флаг включить, чат ответит «анализ запущен», worker посчитает через BullMQ, фронт поллит сессию раз в 2 с.

Ядро: `backend/src/modules/consultations/consultationAi/generate.ts`.

### Шаги внутри `generateDiagnosis`

1. **Rule-based** `preAnalyzeSymptoms` — жёсткие паттерны («биение руля + торможение» → диски и колодки).
2. **Плейбук мастера** `diagnosticPlaybooks.ts` по ключевым словам.
3. Если не хватает данных — сразу fallback, без LLM.
4. Кэш по payload (одинаковые симптомы/авто не гоняют модель повторно).
5. Параллельно подмешивается контекст:
   - похожие кейсы (pgvector HNSW cosine, иначе лексика);
   - few-shot из оценок менеджера («верно / частично / нет»);
   - расшифровка OBD;
   - наблюдения по фото, если были;
   - частые работы сервиса по категории/марке.
6. Вызов diagnosis-модели (`LLM_DIAGNOSIS_MODEL` или `LLM_MODEL`): температура `0.15`, JSON schema, таймаут до **240 с**, `num_ctx` 3072.
7. Ответ мержится с правилами (`mergeDiagnosis`): LLM в приоритете по формулировкам, дубли режутся, слабый summary заменяется rule-based.
8. Проверка качества: summary ≥40 символов, ≥2 причины, ≥2 проверки, не отписка, confidence 0–1. Если плохо — **второй вызов** с замечаниями. Если снова плохо — плейбук.

Схема ответа модели:

```json
{
  "probable_causes": ["…"],
  "recommended_checks": ["…"],
  "urgency": "low|medium|high|critical",
  "confidence": 0.0,
  "estimated_cost_from": 3500,
  "summary": "…"
}
```

Клиент видит диагноз **в том же сообщении ассистента** (`formatDiagnosisChatMessage`): краткий итог, гипотезы, что проверить в сервисе, срочность, нижняя граница цены. Это предварительный план, не вердикт. Disclaimer всегда: результат не заменяет очную диагностику.

Стадии сессии: `CLARIFYING` → `COMPLETED` или `MANUAL_REVIEW_REQUIRED`. При async — промежуточная `DIAGNOSIS_QUEUED`.

### Плейбуки мастера

`engine-misfire`, `engine-no-start`, `engine-check-engine`, `cooling-overheat`, `suspension-knock`, `brakes-vibration`, `at-shift`, `battery-drain`, `ac-weak`, `oil-leak`, `hub-bearing`, `planned-maintenance`.

Каждый: гипотезы, проверки, триггеры срочности. Плейбук уходит в промпт как подсказка и остаётся запасным ответом, если LLM молчит.

---

## Как зовётся модель

Единый адаптер `backend/src/services/ollamaService.ts`:

| `LLM_PROVIDER` | Куда бьём |
|----------------|-----------|
| `openai` | `POST {LLM_CLOUD_BASE_URL}/chat/completions` |
| `ollama` | `POST {LLM_BASE_URL}/api/chat` |

Опционально `LLM_FALLBACK_ENABLED` + `LLM_FALLBACK_PROVIDER` — второй провайдер при сбое первого. Structured output: у Ollama поле `format`, у OpenAI-compatible `response_format.json_schema`; если шлюз схему не принимает (400/502/503), адаптер **повторяет без schema**.

Защита вокруг вызова:

- `LLM_ENABLED` — рубильник;
- circuit breaker (`LLM_CIRCUIT_FAILURE_THRESHOLD`, cooldown);
- облако + `LLM_CLOUD_PII_ALLOWED=false` → `redactPiiDeep` перед отправкой;
- метрики Prometheus: latency, prompt/completion tokens, cache hit, validation fail, circuit open.

Очередь одновременных диагнозов: `diagnosisQueue.service.ts` (`runDiagnosisQueued`), чтобы не забить провайдер.

---

## Боковые контуры

### Фото

`POST /api/consultations/:id/photo` → magic-bytes + sanitize EXIF → `visionService.ts`. Наблюдения кладутся в `flowState.photo_observations` и потом попадают в промпт диагноза. Модель по умолчанию `llava` (`LLM_VISION_MODEL`).

На демо облачный vision **заблокирован** политикой PII: фото в Gemini не уходит, клиенту говорят описать симптомы текстом.

### Память кейсов

`caseMemory.service.ts` + `embeddingService.ts`. После консультаций строится вектор документа кейса (`nomic-embed-text` или cloud embedding). Поиск: pgvector HNSW cosine, иначе пересечение слов (`CASE_MEMORY_MAX_SCAN`). В промпт идут только анонимные поля: марка/модель/категория/работы, без сырого текста клиента.

### Обратная связь менеджера

Вердикт верно / частично / нет → `ConsultationFeedback` → метрики «Качество ИИ» и few-shot в следующий диагноз (`consultationFeedback.service.ts`). Для «частично» и «неверно» обязательна реальная причина.

### ИИ-студия в админке

Статус моделей, сценарии вопросов, справочники, память кейсов, обратная связь. API: `/api/admin` (frontend `adminAi.ts`).

---

## После диагноза

Дальше нейросеть не нужна:

1. Заявка: `POST /api/service-requests` (или гостевой эндпоинт).
2. Запись: `/api/bookings`.
3. PDF отчёта консультации.
4. Гостевую сессию можно **claim**-ить на профиль после логина.

Воронка: `consult_started`, `diagnosis_shown` и другие события на `/api/product-events`.

---

## Надёжность и оценка качества

| Механизм | Зачем |
|----------|--------|
| Rule-based + плейбук | Сессия жива без модели |
| Кэш диагноза | Не гонять LLM на одинаковый payload |
| Circuit breaker | Не долбить мёртвый шлюз |
| Quality gate + retry | Отсечь отписки и пустые массивы |
| PII redact | Облако без телефонов/ФИО |
| Nightly live eval | Extraction + diagnosis, 10 golden-кейсов, порог 80%, fail-closed без `LLM_API_KEY` |
| Rule-based eval | 38 сценариев в обычных тестах |
| PR / e2e | `LLM_ENABLED=false` — чат проверяется без живой модели |

Код eval: `backend/src/modules/eval/liveLlmEval.ts`, `consultationEval.service.ts`. Workflow: `.github/workflows/llm-eval-nightly.yml`.

---

## Карта файлов

| Путь | Роль |
|------|------|
| `frontend/src/features/consultations/` | Чат, SSE, фазы UI |
| `backend/src/modules/consultations/consultations.router.ts` | REST + лимиты |
| `backend/src/modules/consultations/consultations.stream.routes.ts` | SSE |
| `backend/src/modules/consultations/service/messages.ts` | Ход сообщения, книжка, persist |
| `backend/src/services/consultationFlowService.ts` | Оркестратор сценария |
| `backend/src/services/consultationFlow/extract/` | Правила + LLM extraction |
| `backend/src/services/consultationFlow/questions.ts` | Следующий вопрос |
| `backend/src/services/consultationIntent.service.ts` | diagnostic vs service |
| `backend/src/modules/consultations/consultationAi/generate.ts` | Диагноз |
| `backend/src/modules/consultations/consultationAi/preAnalyze.ts` | Rule-based |
| `backend/src/modules/consultations/consultationAi/merge.ts` | Merge LLM + правила |
| `backend/src/modules/consultations/consultationAi/quality.ts` | Fallback и формат чата |
| `backend/src/prompts/consultationPrompts.ts` | Промпты и JSON schema |
| `backend/src/services/ollamaService.ts` | Адаптер провайдеров |
| `backend/src/lib/diagnosticPlaybooks.ts` | Плейбуки мастера |
| `backend/src/services/caseMemory.service.ts` | Похожие кейсы |
| `backend/src/services/visionService.ts` | Фото |
| `backend/src/services/diagnosisJob.service.ts` | Async BullMQ |
| `backend/src/config/env.ts` | Все `LLM_*` флаги |

---

## Связанные документы

- [architecture.md](./architecture.md) — стек, модули API, auth
- [FEATURES-AND-STACK.md](./FEATURES-AND-STACK.md) — каталог фич, плейбуки, надёжность
- [ONBOARDING.md](./ONBOARDING.md) — как включить Ollama или VseLLM
- [product.md](./product.md) — экраны `/consult` и кабинетов
- [testing.md](./testing.md) — eval и e2e без LLM
- [privacy-processing.md](./privacy-processing.md) — PII и облако
