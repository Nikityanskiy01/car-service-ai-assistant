import { describe, expect, it } from 'vitest';

describe('manager workdesk remainder', () => {
  it('shows leftover attention after the first 12', () => {
    const total = 20;
    const shown = Math.min(12, total);
    const rest = total - shown;
    expect(shown).toBe(12);
    expect(rest).toBe(8);
  });
});
