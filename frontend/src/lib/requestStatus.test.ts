import { describe, expect, it } from 'vitest';
import { allowedNextStatuses, queueBadgeCount } from './requestStatus';

describe('requestStatus', () => {
  it('hides forbidden next statuses', () => {
    expect(allowedNextStatuses('COMPLETED')).toEqual([]);
    expect(allowedNextStatuses('NEW')).toEqual(['IN_PROGRESS', 'CANCELLED']);
  });

  it('does not double-count NEW that already breached SLA', () => {
    expect(queueBadgeCount({ newCount: 10, slaCount: 4, slaNewCount: 3 })).toBe(11);
  });
});
