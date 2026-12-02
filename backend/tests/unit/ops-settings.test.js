import { clampServiceBays, clampSlaMinutes, DEFAULT_SERVICE_BAYS, DEFAULT_SLA_MINUTES } from '../../src/lib/opsSettings.js';
import { slotOverlapWindow } from '../../src/lib/slotCapacity.js';

describe('ops settings clamps', () => {
  it('keeps SLA between 5 and 120 minutes', () => {
    expect(clampSlaMinutes(15)).toBe(15);
    expect(clampSlaMinutes(1)).toBe(5);
    expect(clampSlaMinutes(400)).toBe(120);
    expect(clampSlaMinutes('nope')).toBe(DEFAULT_SLA_MINUTES);
  });

  it('keeps service bays between 1 and 12', () => {
    expect(clampServiceBays(2)).toBe(2);
    expect(clampServiceBays(0)).toBe(1);
    expect(clampServiceBays(99)).toBe(12);
    expect(clampServiceBays(undefined)).toBe(DEFAULT_SERVICE_BAYS);
  });
});

describe('slot overlap window', () => {
  it('covers ±30 minutes around the slot', () => {
    const at = new Date('2026-09-15T12:00:00.000Z');
    const { start, end } = slotOverlapWindow(at);
    expect(end.getTime() - start.getTime()).toBe(60 * 60_000);
    expect(at.getTime() - start.getTime()).toBe(30 * 60_000);
  });
});
