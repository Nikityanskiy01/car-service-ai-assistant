import type { IntegrationConnection, IntegrationConnectionStatus, IntegrationProvider } from '../types/integration';

export type IntegrationCatalogCategory =
  | 'ALL'
  | 'CRM'
  | 'ACCOUNTING'
  | 'AUTOSERVICE'
  | 'ONLINE_BOOKING'
  | 'DEVELOPER';

export const INTEGRATION_CATEGORY_LABELS: Record<IntegrationCatalogCategory, string> = {
  ALL: 'Все системы',
  CRM: 'CRM',
  ACCOUNTING: 'Учётные системы',
  AUTOSERVICE: 'Системы для автосервисов',
  ONLINE_BOOKING: 'Онлайн-запись',
  DEVELOPER: 'Для разработчиков и обмена',
};

export type ProviderCatalogEntry = {
  provider: IntegrationProvider;
  category: IntegrationCatalogCategory;
  shortMark: string;
  description: string;
  /** Упрощённая оценка готовности (по коду адаптера, не по прод-проверке). */
  readiness: 'implemented' | 'partial' | 'generic' | 'file';
};

export const INTEGRATION_PROVIDER_CATALOG: ProviderCatalogEntry[] = [
  {
    provider: 'ONE_C',
    category: 'ACCOUNTING',
    shortMark: '1С',
    description:
      'Не нативная 1С: исходящая передача заявок через универсальный REST-адаптер (HTTPS, настраиваемый endpoint).',
    readiness: 'generic',
  },
  {
    provider: 'AUTODEALER_DESKTOP',
    category: 'AUTOSERVICE',
    shortMark: 'AD',
    description:
      'Файловый обмен: исходящая выгрузка JSON, CSV или XML на согласованный HTTPS drop (не API АвтоДилер).',
    readiness: 'file',
  },
  {
    provider: 'AUTODEALER_WEB',
    category: 'AUTOSERVICE',
    shortMark: 'AW',
    description:
      'Универсальный REST-адаптер: исходящая отправка заявок по baseUrl и токену (без нативного протокола АвтоДилер Web).',
    readiness: 'generic',
  },
  {
    provider: 'AUTODEALER_ONLINE',
    category: 'ONLINE_BOOKING',
    shortMark: 'AO',
    description:
      'Универсальный REST-адаптер для облачной версии: только исходящая передача заявок, без двусторонней синхронизации.',
    readiness: 'generic',
  },
  {
    provider: 'BITRIX24',
    category: 'CRM',
    shortMark: 'B24',
    description: 'Исходящее создание лидов во входящий webhook REST Bitrix24. Обновление и импорт не реализованы.',
    readiness: 'implemented',
  },
  {
    provider: 'AMOCRM',
    category: 'CRM',
    shortMark: 'amo',
    description:
      'Исходящее создание сделок amoCRM API v4 по access-токену. OAuth-мастер и обратный импорт не реализованы.',
    readiness: 'implemented',
  },
  {
    provider: 'YCLIENTS',
    category: 'ONLINE_BOOKING',
    shortMark: 'YC',
    description:
      'Исходящая передача заявок в YCLIENTS Partner API (companyId + token). Полноценный обмен записями — по коду адаптера, без проверки на проде.',
    readiness: 'partial',
  },
  {
    provider: 'MOYSKLAD',
    category: 'ACCOUNTING',
    shortMark: 'МС',
    description:
      'Исходящее создание заказов покупателя в МойСклад remap 1.2. Только push заявок, без двусторонней синхронизации.',
    readiness: 'implemented',
  },
  {
    provider: 'MEGAPLAN',
    category: 'CRM',
    shortMark: 'МП',
    description: 'Исходящее создание сделок Мегаплан API v3. Ограниченный набор полей, без импорта.',
    readiness: 'partial',
  },
  {
    provider: 'GENERIC_REST',
    category: 'DEVELOPER',
    shortMark: 'REST',
    description:
      'Универсальный REST: проверка health и исходящий POST заявок. Флаги bidirectional в capabilities не подкреплены pull-логикой.',
    readiness: 'generic',
  },
  {
    provider: 'GENERIC_WEBHOOK',
    category: 'DEVELOPER',
    shortMark: 'WH',
    description: 'Исходящий HTTPS POST при создании заявки на ваш URL. Входящие события — отдельный публичный endpoint.',
    readiness: 'implemented',
  },
  {
    provider: 'FILE_EXCHANGE',
    category: 'DEVELOPER',
    shortMark: 'FX',
    description: 'Исходящая пакетная выгрузка JSON, CSV или XML на HTTPS drop. Без обратного импорта.',
    readiness: 'file',
  },
];

export function catalogEntry(provider: IntegrationProvider): ProviderCatalogEntry {
  return (
    INTEGRATION_PROVIDER_CATALOG.find((e) => e.provider === provider) ?? {
      provider,
      category: 'DEVELOPER',
      shortMark: provider.slice(0, 3),
      description: '',
      readiness: 'generic',
    }
  );
}

export function filterCatalogByCategory(category: IntegrationCatalogCategory): ProviderCatalogEntry[] {
  if (category === 'ALL') return INTEGRATION_PROVIDER_CATALOG;
  return INTEGRATION_PROVIDER_CATALOG.filter((e) => e.category === category);
}

export type ConnectionSummaryBucket = 'working' | 'paused' | 'attention' | 'setup';

/** Взаимоисключающая категория для сводки (по фактическим полям API). */
export function connectionSummaryBucket(c: IntegrationConnection): ConnectionSummaryBucket {
  const status = c.status;
  if (status === 'REQUIRES_SETUP' || status === 'NOT_CONFIGURED' || status === 'TESTING') {
    return 'setup';
  }
  if (status === 'PAUSED' || !c.enabled) {
    return 'paused';
  }
  if (
    status === 'AUTH_ERROR' ||
    status === 'UNAVAILABLE' ||
    status === 'LIMITED' ||
    Boolean(c.lastErrorMessage)
  ) {
    return 'attention';
  }
  if (c.enabled && status === 'CONNECTED' && c.lastSyncAt) {
    return 'working';
  }
  return 'attention';
}

export function summarizeConnections(connections: IntegrationConnection[]) {
  const buckets = { working: 0, paused: 0, attention: 0, setup: 0 };
  for (const c of connections) {
    buckets[connectionSummaryBucket(c)] += 1;
  }
  return { total: connections.length, ...buckets };
}

export type ConnectionUiHint = {
  secondary?: string;
  tone: 'neutral' | 'success' | 'warning' | 'danger' | 'muted';
};

export function connectionUiHint(c: IntegrationConnection): ConnectionUiHint {
  if (!c.enabled && c.status === 'PAUSED') {
    return { secondary: 'Синхронизация выключена вручную', tone: 'muted' };
  }
  if (c.enabled && c.status === 'CONNECTED' && !c.lastSyncAt) {
    return { secondary: 'Включено, успешный обмен ещё не подтверждён', tone: 'warning' };
  }
  if (c.status === 'AUTH_ERROR') {
    return { secondary: 'Проверьте токен или учётные данные', tone: 'danger' };
  }
  if (c.status === 'UNAVAILABLE') {
    return { secondary: 'Внешняя система не отвечает или отклоняет запросы', tone: 'danger' };
  }
  return { tone: 'neutral' };
}

export function integrationConnectionModeLabel(mode: string | null | undefined): string {
  const m = String(mode || '').toLowerCase();
  if (m === 'file') return 'Файловый обмен';
  if (m === 'api') return 'Обмен по API';
  return mode ? String(mode) : 'Обмен по API';
}

export function formatIntegrationWhen(iso: string | null | undefined): string {
  if (!iso) return '—';
  try {
    return new Date(iso).toLocaleString('ru-RU', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return '—';
  }
}

export function truncateError(message: string | null | undefined, max = 72): string {
  if (!message) return '—';
  const t = message.trim();
  if (t.length <= max) return t;
  return `${t.slice(0, max - 1)}…`;
}

export type WizardFieldKind = 'text' | 'password' | 'url';

export type WizardFieldDef = {
  key: string;
  label: string;
  hint?: string;
  kind: WizardFieldKind;
  placeholder?: string;
  required?: boolean;
  configKey?: boolean;
  credentialKey?: string;
};

export function wizardFieldsForProvider(provider: IntegrationProvider): WizardFieldDef[] {
  const name: WizardFieldDef = {
    key: 'name',
    label: 'Название подключения',
    kind: 'text',
    required: true,
    configKey: false,
  };

  switch (provider) {
    case 'BITRIX24':
      return [
        name,
        {
          key: 'baseUrl',
          label: 'URL входящего вебхука',
          hint: 'https://ваш-портал.bitrix24.ru/rest/1/ключ/',
          kind: 'url',
          required: true,
          configKey: true,
        },
        {
          key: 'token',
          label: 'Токен вебхука (если не в URL)',
          kind: 'password',
          credentialKey: 'token',
        },
      ];
    case 'AMOCRM':
      return [
        name,
        {
          key: 'baseUrl',
          label: 'Адрес amoCRM',
          hint: 'https://поддомен.amocrm.ru',
          kind: 'url',
          required: true,
          configKey: true,
        },
        {
          key: 'token',
          label: 'Access token',
          kind: 'password',
          required: true,
          credentialKey: 'token',
        },
      ];
    case 'MOYSKLAD':
      return [
        name,
        {
          key: 'baseUrl',
          label: 'URL API',
          placeholder: 'https://api.moysklad.ru/api/remap/1.2',
          kind: 'url',
          configKey: true,
        },
        {
          key: 'token',
          label: 'Токен API',
          kind: 'password',
          required: true,
          credentialKey: 'token',
        },
      ];
    case 'YCLIENTS':
      return [
        name,
        {
          key: 'companyId',
          label: 'ID филиала (companyId)',
          kind: 'text',
          required: true,
          configKey: true,
        },
        {
          key: 'token',
          label: 'Partner token',
          kind: 'password',
          required: true,
          credentialKey: 'token',
        },
      ];
    case 'MEGAPLAN':
      return [
        name,
        {
          key: 'baseUrl',
          label: 'Адрес API Мегаплан',
          kind: 'url',
          required: true,
          configKey: true,
        },
        {
          key: 'token',
          label: 'Токен доступа',
          kind: 'password',
          required: true,
          credentialKey: 'token',
        },
      ];
    case 'GENERIC_WEBHOOK':
      return [
        name,
        {
          key: 'webhookUrl',
          label: 'URL для исходящего POST',
          kind: 'url',
          required: true,
          configKey: true,
        },
      ];
    case 'FILE_EXCHANGE':
    case 'AUTODEALER_DESKTOP':
      return [
        name,
        {
          key: 'webhookUrl',
          label: 'HTTPS drop URL',
          kind: 'url',
          required: true,
          configKey: true,
        },
        {
          key: 'format',
          label: 'Формат (json, csv, xml)',
          kind: 'text',
          configKey: true,
          placeholder: 'json',
        },
      ];
    default:
      return [
        name,
        {
          key: 'baseUrl',
          label: 'Базовый URL API',
          kind: 'url',
          required: true,
          configKey: true,
        },
        {
          key: 'healthPath',
          label: 'Путь проверки соединения',
          kind: 'text',
          configKey: true,
          placeholder: '/health',
        },
        {
          key: 'token',
          label: 'Токен или API key',
          kind: 'password',
          credentialKey: 'token',
        },
      ];
  }
}

export function buildCreatePayload(
  provider: IntegrationProvider,
  values: Record<string, string>,
): {
  name: string;
  provider: IntegrationProvider;
  mode: string;
  config: Record<string, unknown>;
  credentials?: Record<string, string>;
} {
  const fields = wizardFieldsForProvider(provider);
  const config: Record<string, unknown> = {};
  const credentials: Record<string, string> = {};
  let name = values.name?.trim() || '';
  for (const field of fields) {
    const raw = values[field.key]?.trim() ?? '';
    if (!raw) continue;
    if (field.credentialKey) {
      credentials[field.credentialKey] = raw;
    } else if (field.configKey !== false && field.key !== 'name') {
      config[field.key] = raw;
    }
  }
  if (!name) {
    const entry = catalogEntry(provider);
    name = entry.shortMark;
  }
  const mode =
    provider === 'FILE_EXCHANGE' || provider === 'AUTODEALER_DESKTOP' ? 'file' : 'api';
  return {
    name,
    provider,
    mode,
    config,
    credentials: Object.keys(credentials).length ? credentials : undefined,
  };
}

export const SETUP_STATUSES = new Set<IntegrationConnectionStatus>([
  'NOT_CONFIGURED',
  'REQUIRES_SETUP',
  'TESTING',
]);