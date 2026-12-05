import type { IntegrationJob, IntegrationJobStatus } from '../types/integration';

export const INTEGRATION_JOB_MAX_ATTEMPTS = 5;

export const RETRYABLE_JOB_STATUSES: IntegrationJobStatus[] = ['FAILED', 'DEAD_LETTER', 'RETRYING'];

export const CANCELLABLE_JOB_STATUSES: IntegrationJobStatus[] = ['PENDING', 'RETRYING', 'FAILED'];

export type IntegrationJobsSummary = {
  total: number;
  byStatus: Record<IntegrationJobStatus, number>;
};

export type IntegrationJobListItem = IntegrationJob & {
  connectionName?: string | null;
};

const ENTITY_TYPE_LABELS: Record<string, string> = {
  service_request: 'Заявка',
  contact: 'Контакт',
};

const EVENT_TYPE_LABELS: Record<string, string> = {
  'request.created': 'Создание заявки во внешней системе',
  'request.updated': 'Обновление заявки во внешней системе',
  SYNC_OUTBOUND: 'Исходящая синхронизация',
  SYNC_INBOUND: 'Входящая синхронизация',
};

const ERROR_HINTS: Record<string, string> = {
  REQUEST_NOT_FOUND: 'Исходная заявка не найдена в базе.',
  CONNECTION_NOT_FOUND: 'Подключение удалено или недоступно.',
  UNSUPPORTED_PROVIDER: 'Для провайдера нет адаптера.',
  EMPTY_EXTERNAL_ID: 'Внешняя система не вернула идентификатор.',
  DISPATCH_FAILED: 'Ошибка при отправке во внешнюю систему.',
};

export function integrationEntityTypeLabel(entityType: string): string {
  return ENTITY_TYPE_LABELS[entityType] || entityType;
}

export function integrationEventTypeLabel(eventType: string): string {
  return EVENT_TYPE_LABELS[eventType] || eventType.replaceAll('_', ' ');
}

export function humanizeJobError(code: string | null | undefined, message: string | null | undefined): string {
  const c = (code || '').trim();
  const m = (message || '').trim();
  if (c && ERROR_HINTS[c]) return ERROR_HINTS[c];
  if (m.includes('401') || /unauthorized/i.test(m)) return 'Ошибка авторизации во внешней системе.';
  if (m.includes('403') || /forbidden/i.test(m)) return 'Доступ к внешней системе запрещён.';
  if (m.includes('429')) return 'Превышен лимит запросов; повтор возможен позже.';
  if (/timeout|timed out/i.test(m)) return 'Истекло время ожидания ответа.';
  if (m.includes('REQUEST_NOT_FOUND')) return ERROR_HINTS.REQUEST_NOT_FOUND!;
  if (m) return m.length > 160 ? `${m.slice(0, 160)}…` : m;
  if (c) return c;
  return 'Причина не указана';
}

export function jobCanRetry(status: IntegrationJobStatus): boolean {
  return RETRYABLE_JOB_STATUSES.includes(status);
}

export function jobCanCancel(status: IntegrationJobStatus): boolean {
  return CANCELLABLE_JOB_STATUSES.includes(status);
}

export function formatAttemptProgress(attemptCount: number): string {
  return `${attemptCount} / ${INTEGRATION_JOB_MAX_ATTEMPTS}`;
}

export type JobKpiKey =
  | 'total'
  | 'pending'
  | 'processing'
  | 'succeeded'
  | 'failed'
  | 'attention';

export function summarizeJobsFromApi(summary: IntegrationJobsSummary | undefined): Record<JobKpiKey, number> {
  const by = summary?.byStatus;
  const total = summary?.total ?? 0;
  const pending = (by?.PENDING ?? 0) + (by?.RETRYING ?? 0);
  const processing = by?.PROCESSING ?? 0;
  const succeeded = by?.SUCCEEDED ?? 0;
  const failed = by?.FAILED ?? 0;
  const attention = by?.DEAD_LETTER ?? 0;
  return { total, pending, processing, succeeded, failed, attention };
}

export function jobSortKey(job: IntegrationJob): number {
  return new Date(job.updatedAt).getTime();
}

export function filterJobsClientSide(
  jobs: IntegrationJobListItem[],
  q: string,
): IntegrationJobListItem[] {
  const needle = q.trim().toLowerCase();
  if (!needle) return jobs;
  return jobs.filter((job) => {
    const hay = [
      job.id,
      job.connectionName,
      job.entityId,
      job.lastErrorCode,
      job.lastErrorMessage,
      job.eventType,
      job.entityType,
    ]
      .filter(Boolean)
      .join(' ')
      .toLowerCase();
    return hay.includes(needle);
  });
}