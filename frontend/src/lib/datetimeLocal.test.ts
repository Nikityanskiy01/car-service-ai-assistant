import { describe, expect, it } from 'vitest';
import {
  formatDateDisplay,
  formatDatetimeDisplay,
  parseDateInput,
  parseDatetimeInput,
  parseDatetimeLocalValue,
  toDatetimeLocalValue,
  validateDatetimeLocal,
} from './datetimeLocal';

describe('datetimeLocal', () => {
  it('formats display in ru style', () => {
    expect(formatDatetimeDisplay('2026-07-12T12:30')).toBe('12.07.2026, 12:30');
    expect(formatDateDisplay('2026-07-12')).toBe('12.07.2026');
  });

  it('parses iso and ru manual input', () => {
    expect(parseDatetimeInput('2026-07-12T12:30')).toBe('2026-07-12T12:30');
    expect(parseDatetimeInput('12.07.2026, 12:30')).toBe('2026-07-12T12:30');
    expect(parseDatetimeInput('12.07.2026 09:05')).toBe('2026-07-12T09:05');
    expect(parseDateInput('12.07.2026')).toBe('2026-07-12');
  });

  it('validates min constraint', () => {
    expect(validateDatetimeLocal('2026-07-12T10:00', { min: '2026-07-12T12:00' })).toMatch(/позднее/);
    expect(validateDatetimeLocal('2026-07-12T12:30', { min: '2026-07-12T12:00' })).toBeNull();
  });

  it('round-trips via Date', () => {
    const source = new Date(2026, 6, 12, 15, 45);
    const value = toDatetimeLocalValue(source);
    expect(parseDatetimeLocalValue(value)).toEqual({ y: 2026, m: 7, d: 12, h: 15, min: 45 });
  });
});