import { describe, expect, it } from 'vitest';
import {
  adminServiceRequestPath,
  conflictCanResolve,
  conflictHeadline,
  formatConflictDisplayValue,
  summarizeConflictsFromApi,
} from './integrationsConflictsUi';

describe('integrationsConflictsUi', () => {
  it('summarizes conflict KPI from API', () => {
    const stats = summarizeConflictsFromApi({
      total: 5,
      connectionsWithOpen: 2,
      byStatus: {
        OPEN: 2,
        POSTPONED: 1,
        RESOLVED_LOCAL: 1,
        RESOLVED_EXTERNAL: 1,
        RESOLVED_MERGED: 0,
      },
    });
    expect(stats.open).toBe(2);
    expect(stats.resolved).toBe(2);
    expect(stats.connectionsWithOpen).toBe(2);
  });

  it('localizes request status values', () => {
    const v = formatConflictDisplayValue('IN_PROGRESS', 'status');
    expect(v.display).toBe('В работе');
    expect(v.title).toContain('IN_PROGRESS');
  });

  it('gates resolve actions', () => {
    expect(conflictCanResolve('OPEN')).toBe(true);
    expect(conflictCanResolve('POSTPONED')).toBe(true);
    expect(conflictCanResolve('RESOLVED_LOCAL')).toBe(false);
  });

  it('builds human headlines', () => {
    expect(conflictHeadline('phone')).toContain('телефона');
    expect(conflictHeadline('custom_field')).toContain('custom_field');
  });

  it('links only valid request UUIDs', () => {
    expect(adminServiceRequestPath('demo-local-1')).toBeNull();
    expect(adminServiceRequestPath('550e8400-e29b-41d4-a716-446655440000')).toContain('/requests/');
  });
});