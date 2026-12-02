import { describe, expect, it } from 'vitest';
import { attentionScore, matchesOwner, requestNeedsFeedback } from './managerRequestHelpers';
import type { AttentionItem } from './managerRequestHelpers';
import type { ServiceRequest } from '../types/serviceRequest';

function request(source?: string): ServiceRequest {
  const flowState = {
    source,
    diagnosis: source ? { status: 'NOT_APPLICABLE' as const } : { urgency: 'high' as const },
  };
  return {
    id: 'r1',
    status: 'COMPLETED',
    version: 1,
    createdAt: new Date(Date.now() - 48 * 3600_000).toISOString(),
    consultationSession: {
      flowState: flowState as NonNullable<ServiceRequest['consultationSession']>['flowState'],
    },
  };
}

describe('requestNeedsFeedback', () => {
  it('не считает ручной приём кандидатом на оценку диагностики ИИ', () => {
    expect(requestNeedsFeedback(request('manual_intake'))).toBe(false);
    expect(requestNeedsFeedback(request('contact_form'))).toBe(false);
  });

  it('оставляет консультацию ИИ без оценки в очереди оценки', () => {
    expect(requestNeedsFeedback(request())).toBe(true);
  });
});

function item(partial: Partial<AttentionItem>): AttentionItem {
  return {
    id: partial.id || 'a',
    title: 'Запись',
    reason: '',
    to: '/requests/a',
    priority: 0,
    kind: 'request',
    ...partial,
  };
}

describe('очередь стола', () => {
  it('держит критичную и просроченную заявку выше свежего обращения с сайта', () => {
    const critical = item({ kind: 'sla', urgency: 'critical', status: 'NEW' });
    const overdue = item({ kind: 'sla', urgency: 'low', status: 'IN_PROGRESS' });
    const freshContact = item({ kind: 'contact', status: 'NEW' });
    expect(attentionScore(critical)).toBeGreaterThan(attentionScore(freshContact));
    expect(attentionScore(overdue)).toBeGreaterThan(attentionScore(freshContact));
    expect(attentionScore(item({ urgency: 'high', historical: true, status: 'NEW' }))).toBeGreaterThan(
      attentionScore(freshContact),
    );
  });

  it('фильтрует мои заявки и заявки без ответственного', () => {
    const mine = item({ assigneeId: 'manager-1' });
    const other = item({ assigneeId: 'manager-2' });
    const open = item({});
    expect(matchesOwner(mine, 'mine', 'manager-1')).toBe(true);
    expect(matchesOwner(other, 'mine', 'manager-1')).toBe(false);
    expect(matchesOwner(open, 'unassigned', 'manager-1')).toBe(true);
    expect(matchesOwner(mine, 'unassigned', 'manager-1')).toBe(false);
    expect(matchesOwner(other, 'all', 'manager-1')).toBe(true);
  });
});