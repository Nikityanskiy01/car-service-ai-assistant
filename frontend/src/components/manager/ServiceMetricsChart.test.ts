import { describe, expect, it } from 'vitest';
import type { ManagerKpi } from '../../api/dashboard';

function barWidthPct(count: number, max: number) {
  const safeMax = Math.max(max, 1);
  return count ? Math.max(2, (count / safeMax) * 100) : 0;
}

function sampleKpi(): ManagerKpi {
  return {
    periodDays: 7,
    personal: { activeRequests: 2, messagesSent: 1, contactsConverted: 3 },
    funnel: {
      consultationsTotal: 10,
      requestsTotal: 8,
      bookingsTotal: 4,
      completedRequests: 2,
      cancelledRequests: 0,
      conversionConsultationToRequest: 0,
      conversionRequestToBooking: 0,
      conversionCompleted: 0,
      steps: [
        { key: 'consult', label: 'Консультации', count: 10 },
        { key: 'req', label: 'Заявки', count: 8 },
        { key: 'book', label: 'Записи', count: 4 },
        { key: 'done', label: 'Завершено', count: 2 },
      ],
      biggestDropOff: null,
    },
  };
}

describe('ServiceMetricsChart scale', () => {
  it('uses one max for all bars', () => {
    const kpi = sampleKpi();
    const max = Math.max(...kpi.funnel.steps.map((s) => s.count), 1);
    expect(barWidthPct(10, max)).toBe(100);
    expect(barWidthPct(8, max)).toBe(80);
    expect(barWidthPct(2, max)).toBe(20);
  });

  it('handles zero counts', () => {
    expect(barWidthPct(0, 5)).toBe(0);
  });
});