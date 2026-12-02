import { allowedNextStatuses, assertStatusTransition, queueBadgeCount } from '../../src/lib/requestStatus.js';

describe('request status machine', () => {
  it('allows the documented transitions', () => {
    expect(allowedNextStatuses('NEW')).toEqual(['IN_PROGRESS', 'CANCELLED']);
    expect(allowedNextStatuses('IN_PROGRESS')).toEqual(['SCHEDULED', 'COMPLETED', 'CANCELLED']);
    expect(allowedNextStatuses('SCHEDULED')).toEqual(['IN_PROGRESS', 'COMPLETED', 'CANCELLED']);
    expect(allowedNextStatuses('COMPLETED')).toEqual([]);
    expect(allowedNextStatuses('CANCELLED')).toEqual(['NEW', 'IN_PROGRESS']);
  });

  it('rejects COMPLETED → NEW', () => {
    expect(() => assertStatusTransition('COMPLETED', 'NEW')).toThrow(/Нельзя сменить статус/);
  });

  it('allows same-status no-op', () => {
    expect(() => assertStatusTransition('IN_PROGRESS', 'IN_PROGRESS')).not.toThrow();
  });
});

describe('queue badge', () => {
  it('counts SLA plus NEW that are not already in SLA', () => {
    expect(queueBadgeCount({ newCount: 10, slaCount: 4, slaNewCount: 3 })).toBe(11);
    expect(queueBadgeCount({ newCount: 0, slaCount: 2, slaNewCount: 0 })).toBe(2);
  });
});
