import { describe, expect, it } from 'vitest';
import { slaOverdueHint, slaOverdueLabel } from './requestSla';

describe('SLA copy', () => {
  it('builds overdue labels from the service threshold', () => {
    expect(slaOverdueHint(20)).toBe('больше 20 мин');
    expect(slaOverdueLabel(20)).toBe('Без ответа больше 20 мин');
  });
});
