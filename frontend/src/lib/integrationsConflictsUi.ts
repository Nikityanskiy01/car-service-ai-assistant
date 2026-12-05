import { SERVICE_REQUEST_STATUS_LABELS } from './labels';
import type { IntegrationConflict, IntegrationConflictStatus } from '../types/integration';

export type ConflictResolutionId = 'KEEP_LOCAL' | 'ACCEPT_EXTERNAL' | 'MERGE' | 'POSTPONE';

export const CONFLICT_RESOLUTIONS: Array<{
  id: ConflictResolutionId;
  title: string;
  hint: string;
}> = [
  {
    id: 'KEEP_LOCAL',
    title: 'Использовать значение нашей системы',
    hint: 'Зафиксировать выбор локального значения в карточке конфликта. Данные в БД и во внешней CRM не изменяются автоматически.',
  },
  {
    id: 'ACCEPT_EXTERNAL',
    title: 'Использовать значение внешней системы',
    hint: 'Зафиксировать выбор внешнего значения. Локальная заявка или контакт не обновляются — меняется только статус конфликта.',
  },
  {
    id: 'MERGE',
    title: 'Объединить (отметить как слияние)',
    hint: 'Не выполняет слияние полей: сохраняет статус «Разрешено слиянием» без изменения localValue/externalValue и без sync job.',
  },
  {
    id: 'POSTPONE',
    title: 'Отложить решение',
    hint: 'Конфликт остаётся в работе со статусом «Отложено». Срока автоматического возврата нет.',
  },
];

const ENTITY_LABELS: Record<string, string> = {
  service_request: 'Заявка',
  contact: 'Контакт',
};

const FIELD_LABELS: Record<string, string> = {
  phone: 'номер телефона',
  status: 'статус',
  email: 'email',
  name: 'имя',
};

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export function integrationConflictEntityLabel(entityType: string): string {
  return ENTITY_LABELS[entityType] || entityType;
}

export function integrationConflictFieldLabel(field: string): string {
  const key = field.trim().toLowerCase();
  return FIELD_LABELS[key] || field;
}

export function conflictHeadline(field: string): string {
  const key = field.trim().toLowerCase();
  if (key === 'phone') return 'Расхождение номера телефона';
  if (key === 'status') return 'Расхождение статуса заявки';
  const label = integrationConflictFieldLabel(field);
  if (label === field) return `Расхождение поля «${field}»`;
  return `Расхождение: ${label}`;
}

export function formatConflictDisplayValue(
  raw: string | null | undefined,
  fieldName: string,
): { display: string; raw: string | null; title?: string } {
  if (raw == null || raw === '') {
    return { display: '—', raw: null, title: 'Пустое значение' };
  }
  const trimmed = String(raw).trim();
  if (fieldName.toLowerCase() === 'status') {
    const localized =
      (SERVICE_REQUEST_STATUS_LABELS as Record<string, string>)[trimmed] || trimmed;
    const title = localized !== trimmed ? `Код: ${trimmed}` : undefined;
    return { display: localized, raw: trimmed, title };
  }
  try {
    if (trimmed.startsWith('{') || trimmed.startsWith('[')) {
      const parsed = JSON.parse(trimmed);
      return { display: JSON.stringify(parsed, null, 2), raw: trimmed, title: trimmed };
    }
  } catch {
    /* plain string */
  }
  if (trimmed.length > 240) {
    return { display: `${trimmed.slice(0, 240)}…`, raw: trimmed, title: trimmed };
  }
  return { display: trimmed, raw: trimmed };
}

export function conflictCanResolve(status: IntegrationConflictStatus | string): boolean {
  return status === 'OPEN' || status === 'POSTPONED';
}

export function conflictListSubtitle(c: IntegrationConflict): string {
  const entity = integrationConflictEntityLabel(c.entityType);
  const field = integrationConflictFieldLabel(c.fieldName);
  return `${entity} — ${field}`;
}

export type ConflictKpiKey = 'open' | 'postponed' | 'resolved' | 'connectionsWithOpen';

export function summarizeConflictsFromApi(
  summary:
    | {
        total: number;
        byStatus: Record<IntegrationConflictStatus, number>;
        connectionsWithOpen: number;
      }
    | undefined,
): Record<ConflictKpiKey, number> {
  const by = summary?.byStatus;
  const resolved =
    (by?.RESOLVED_LOCAL ?? 0) + (by?.RESOLVED_EXTERNAL ?? 0) + (by?.RESOLVED_MERGED ?? 0);
  return {
    open: by?.OPEN ?? 0,
    postponed: by?.POSTPONED ?? 0,
    resolved,
    connectionsWithOpen: summary?.connectionsWithOpen ?? 0,
  };
}

export function resolveConfirmText(
  c: IntegrationConflict,
  resolution: ConflictResolutionId,
  externalSystemLabel: string,
): string {
  const local = formatConflictDisplayValue(c.localValue, c.fieldName).display;
  const external = formatConflictDisplayValue(c.externalValue, c.fieldName).display;
  const base = `${conflictHeadline(c.fieldName)} · ${c.connectionName || 'Подключение'}. Локально: «${local}». ${externalSystemLabel}: «${external}».`;
  const meta = CONFLICT_RESOLUTIONS.find((r) => r.id === resolution);
  return `${base} ${meta?.hint || ''}`.trim();
}

export function resolveSuccessToast(resolution: ConflictResolutionId): string {
  switch (resolution) {
    case 'KEEP_LOCAL':
      return 'Конфликт закрыт: зафиксирован выбор локального значения';
    case 'ACCEPT_EXTERNAL':
      return 'Конфликт закрыт: зафиксирован выбор внешнего значения';
    case 'MERGE':
      return 'Конфликт отмечен как разрешённый слиянием (данные не менялись)';
    case 'POSTPONE':
      return 'Конфликт отложен';
    default:
      return 'Статус конфликта обновлён';
  }
}

export function adminServiceRequestPath(entityId: string): string | null {
  if (!UUID_RE.test(entityId)) return null;
  return `/dashboard/admin/operations/requests/${entityId}`;
}

export function isResolvableEntityId(entityId: string): boolean {
  return UUID_RE.test(entityId);
}