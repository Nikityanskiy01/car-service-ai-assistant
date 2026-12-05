import { describe, expect, it } from 'vitest';
import {
  humanizeJobError,
  integrationEventTypeLabel,
  jobCanCancel,
  jobCanRetry,
  summarizeJobsFromApi,
} from './integrationsJobsUi';

describe('integrationsJobsUi', () => {
  it('summarizes API job stats', () => {
    const stats = summarizeJobsFromApi({
      total: 10,
      byStatus: {
        PENDING: 2,
        PROCESSING: 1,
        RETRYING: 1,
        SUCCEEDED: 3,
        FAILED: 1,
        DEAD_LETTER: 2,
        CANCELLED: 0,
      },
    });
    expect(stats.pending).toBe(3);
    expect(stats.attention).toBe(2);
    expect(stats.failed).toBe(1);
    expect(stats.total).toBe(10);
  });

  it('does not count cancelled as failed', () => {
    const stats = summarizeJobsFromApi({
      total: 5,
      byStatus: {
        PENDING: 0,
        PROCESSING: 0,
        RETRYING: 0,
        SUCCEEDED: 0,
        FAILED: 1,
        DEAD_LETTER: 0,
        CANCELLED: 4,
      },
    });
    expect(stats.failed).toBe(1);
  });

  it('labels event types in Russian', () => {
    expect(integrationEventTypeLabel('request.updated')).toContain('Обновление');
    expect(integrationEventTypeLabel('SYNC_OUTBOUND')).toContain('Исходящая');
  });

  it('gates retry and cancel by status', () => {
    expect(jobCanRetry('DEAD_LETTER')).toBe(true);
    expect(jobCanRetry('SUCCEEDED')).toBe(false);
    expect(jobCanCancel('PENDING')).toBe(true);
    expect(jobCanCancel('PROCESSING')).toBe(false);
  });

  it('humanizes known errors', () => {
    expect(humanizeJobError('REQUEST_NOT_FOUND', '')).toContain('заявка');
    expect(humanizeJobError(null, 'HTTP 401 Unauthorized')).toContain('авторизации');
  });
});