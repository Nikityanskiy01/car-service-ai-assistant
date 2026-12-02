import { describe, expect, it } from 'vitest';
import type { ServiceBooking } from '../../../../types/dashboard';
import {
  bookingStatusHint,
  countdownLabel,
  formatServiceTime,
  isSameServiceDay,
  ruCount,
  splitAgenda,
} from './serviceTime';

function booking(partial: Partial<ServiceBooking> & Pick<ServiceBooking, 'id' | 'preferredAt' | 'status'>): ServiceBooking {
  return { ...partial };
}

const NOW = Date.parse('2026-12-01T10:25:00.000Z');

describe('service timezone', () => {
  it('treats Moscow midnight as the service day, not the browser day key', () => {
    const lateEvening = '2026-12-01T20:30:00.000Z';
    const afterMidnight = '2026-12-01T21:30:00.000Z';
    const now = new Date('2026-12-01T12:00:00.000Z');
    expect(isSameServiceDay(lateEvening, now)).toBe(true);
    expect(isSameServiceDay(afterMidnight, now)).toBe(false);
    expect(formatServiceTime('2026-12-01T10:25:00.000Z')).toBe('13:25');
  });
});

describe('countdownLabel', () => {
  it('counts live minutes and does not invent a zero countdown', () => {
    expect(countdownLabel(new Date(NOW + 50 * 60_000).toISOString(), NOW)).toBe('Через 50 мин');
    expect(countdownLabel(new Date(NOW + 30_000).toISOString(), NOW)).toBe('Через 1 мин');
    expect(countdownLabel(new Date(NOW - 1000).toISOString(), NOW)).toBe('Сейчас');
    expect(countdownLabel(new Date(NOW + 90 * 60_000).toISOString(), NOW)).toBe('Через 1 ч 30 мин');
  });
});

describe('splitAgenda', () => {
  const rows = [
    booking({ id: 'b', status: 'CONFIRMED', preferredAt: '2026-12-01T08:15:00.000Z', guestName: 'Денис' }),
    booking({ id: 'a', status: 'PENDING', preferredAt: '2026-12-01T07:30:00.000Z', guestName: 'Гость' }),
    booking({ id: 'c', status: 'PENDING', preferredAt: '2026-12-01T11:15:00.000Z', guestName: 'Владимир' }),
    booking({ id: 'd', status: 'NO_SHOW', preferredAt: '2026-12-01T12:00:00.000Z', guestName: 'Ольга' }),
    booking({ id: 'e', status: 'CANCELLED', preferredAt: '2026-12-01T12:30:00.000Z', guestName: 'Игорь' }),
    booking({ id: 'f', status: 'ARRIVED', preferredAt: '2026-12-01T09:00:00.000Z', guestName: 'Мария' }),
    booking({ id: 'g', status: 'CONFIRMED', preferredAt: '2026-12-01T11:15:00.000Z', guestName: 'Один слот' }),
    booking({ id: 'h', status: 'PENDING', preferredAt: '2026-12-01T06:00:00.000Z', guestName: 'Рано' }),
  ];

  it('orders chronologically, keeps one next visit, and skips closed statuses', () => {
    const agenda = splitAgenda(rows, NOW);
    expect(agenda.past.map((item) => item.id)).toEqual(['h', 'a', 'b', 'f']);
    expect(agenda.next?.id).toBe('c');
    expect(agenda.later.map((item) => item.id)).toEqual(['g', 'd', 'e']);
    expect(agenda.later.some((item) => item.id === 'c')).toBe(false);
    expect(agenda.unresolvedPast).toBe(3);
    expect(agenda.total).toBe(8);
    expect(agenda.confirmed).toBe(2);
    expect(agenda.waiting).toBe(3);
  });

  it('breaks equal times by id and reports an empty upcoming list', () => {
    const same = [
      booking({ id: 'm-2', status: 'PENDING', preferredAt: '2026-12-01T08:00:00.000Z' }),
      booking({ id: 'm-1', status: 'CONFIRMED', preferredAt: '2026-12-01T08:00:00.000Z' }),
    ];
    expect(splitAgenda(same, NOW).past.map((item) => item.id)).toEqual(['m-1', 'm-2']);
    const agenda = splitAgenda(same, NOW);
    expect(agenda.next).toBeNull();
    expect(agenda.later).toHaveLength(0);
  });

  it('counts a fully confirmed and a fully unconfirmed day', () => {
    const confirmed = [booking({ id: '1', status: 'CONFIRMED', preferredAt: '2026-12-01T12:00:00.000Z' })];
    const pending = [booking({ id: '2', status: 'PENDING', preferredAt: '2026-12-01T12:00:00.000Z' })];
    expect(splitAgenda(confirmed, NOW)).toMatchObject({ total: 1, confirmed: 1, waiting: 0, next: confirmed[0] });
    expect(splitAgenda(pending, NOW)).toMatchObject({ total: 1, confirmed: 0, waiting: 1 });
    expect(splitAgenda([], NOW)).toMatchObject({ total: 0, next: null, past: [], later: [] });
  });
});

describe('bookingStatusHint', () => {
  it('explains arrived separately from a finished repair', () => {
    expect(bookingStatusHint('ARRIVED')).toMatch(/приехавш/);
    expect(bookingStatusHint('ARRIVED')).toMatch(/не закончен/);
    expect(bookingStatusHint('CONFIRMED')).toMatch(/не значит/);
  });
});

describe('ruCount', () => {
  it('pluralises clarification counts', () => {
    expect(ruCount(1, 'требует уточнения', 'требуют уточнения', 'требуют уточнения')).toBe('1 требует уточнения');
    expect(ruCount(3, 'требует уточнения', 'требуют уточнения', 'требуют уточнения')).toBe('3 требуют уточнения');
    expect(ruCount(5, 'требует уточнения', 'требуют уточнения', 'требуют уточнения')).toBe('5 требуют уточнения');
  });
});
