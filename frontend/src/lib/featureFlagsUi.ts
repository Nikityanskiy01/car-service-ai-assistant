import type { AdminFeatureFlag } from '../api/schemas';

export type FeatureFlagGroup = 'client' | 'internal';

export type FlagUiMeta = {
  title: string;
  description: string;
  group: FeatureFlagGroup;
  consequencesOff: string;
  consequencesOn: string;
  requiresConfirmToDisable: boolean;
};

export const FEATURE_FLAG_UI: Record<string, FlagUiMeta> = {
  consult_public: {
    title: 'ИИ-диагностика на сайте',
    description: 'Публичный чат-консультация и создание гостевых сессий через API.',
    group: 'client',
    consequencesOff:
      'Кнопки и страница /consult показывают заглушку; POST /api/consultations возвращает 503. Уже начатые сессии и кабинет менеджера не удаляются.',
    consequencesOn:
      'Сайт снова принимает новые консультации. Работа LLM по-прежнему зависит от LLM_ENABLED и провайдера.',
    requiresConfirmToDisable: true,
  },
  booking_public: {
    title: 'Онлайн-запись на сайте',
    description: 'Гостевая запись и создание записи клиентом через API.',
    group: 'client',
    consequencesOff:
      'Страница /booking недоступна для новых заявок; POST /api/bookings/guest и запись клиента — 503. Существующие записи и ручное создание менеджером сохраняются.',
    consequencesOn: 'Публичная форма записи снова доступна. Слоты и календарь не меняются.',
    requiresConfirmToDisable: true,
  },
  diagnosis_async: {
    title: 'Фоновая обработка диагностики',
    description: 'Постановка финального диагноза в очередь BullMQ (Redis) вместо синхронного ответа.',
    group: 'internal',
    consequencesOff:
      'Новые диагнозы считаются синхронно в процессе API. Уже поставленные jobs в Redis не отменяются автоматически.',
    consequencesOn:
      'При наличии REDIS_URL и worker новые диагнозы уходят в очередь. На стенде часто выключено через env DIAGNOSIS_ASYNC_ENABLED.',
    requiresConfirmToDisable: true,
  },
  case_memory_semantic: {
    title: 'Семантическая память кейсов',
    description: 'Embeddings и векторный поиск похожих кейсов для подсказок ИИ.',
    group: 'internal',
    consequencesOff:
      'createEmbedding использует псевдо-вектор; семантический ANN не даёт качественных совпадений. Lexical fallback в getRelevantCases может продолжаться, если включён CASE_MEMORY_LEXICAL_FALLBACK.',
    consequencesOn:
      'При LLM_ENABLED снова запрашиваются реальные embeddings. Существующие векторы в БД не удаляются.',
    requiresConfirmToDisable: true,
  },
};

export const FLAG_GROUP_ORDER: FeatureFlagGroup[] = ['client', 'internal'];

export const FLAG_GROUP_LABEL: Record<FeatureFlagGroup, string> = {
  client: 'Клиентские функции',
  internal: 'Внутренние механизмы',
};

/** Порядок карточек в DOM (мобильная читабельность); на desktop позиции задаёт CSS grid-area. */
export const FEATURE_FLAG_GRID_DOM_ORDER = [
  'consult_public',
  'booking_public',
  'diagnosis_async',
  'case_memory_semantic',
] as const;

export const FEATURE_FLAG_GRID_AREA: Record<(typeof FEATURE_FLAG_GRID_DOM_ORDER)[number], string> = {
  consult_public: 'consult',
  booking_public: 'booking',
  diagnosis_async: 'diagnosis',
  case_memory_semantic: 'semantic',
};

export function flagUiMeta(key: string): FlagUiMeta {
  return (
    FEATURE_FLAG_UI[key] ?? {
      title: key,
      description: '',
      group: 'internal',
      consequencesOff: '',
      consequencesOn: '',
      requiresConfirmToDisable: true,
    }
  );
}

export function isFlagEditable(row: AdminFeatureFlag): boolean {
  return row.envOverride === null;
}

export function sourceLabel(row: AdminFeatureFlag): string {
  if (row.envOverride !== null) return 'Управляется серверной конфигурацией';
  if (row.source === 'db') return 'Управляется из кабинета';
  return 'Значение по умолчанию';
}

export function envKeysHint(key: string): string {
  const hints: Record<string, string> = {
    consult_public: 'FEATURE_CONSULT_PUBLIC, LLM_ENABLED (только выкл.)',
    booking_public: 'FEATURE_BOOKING_PUBLIC',
    diagnosis_async: 'FEATURE_DIAGNOSIS_ASYNC, DIAGNOSIS_ASYNC_ENABLED (только выкл.)',
    case_memory_semantic: 'FEATURE_CASE_MEMORY_SEMANTIC, CASE_MEMORY_SEMANTIC_ENABLED (только выкл.)',
  };
  return hints[key] ?? '';
}

export function envLockDetail(key: string): string {
  const envHint = envKeysHint(key);
  return `Переключение недоступно: действует переменная окружения${envHint ? ` (${envHint})` : ''}.`;
}

export function effectiveStateLabel(enabled: boolean): string {
  return enabled ? 'Включено' : 'Выключено';
}