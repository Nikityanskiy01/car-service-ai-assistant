import { describe, expect, it } from 'vitest';
import { bookingActions, primaryAction } from './bookingActions';

const base = { client: { phone: '+7 900 000-00-00' }, guestPhone: null as string | null };

describe('bookingActions', () => {
  it('offers confirm, arrival, reschedule, no-show and cancel for a pending visit', () => {
    const ids = bookingActions({ status: 'PENDING', ...base }, true).map((action) => action.id);
    expect(ids).toEqual(['call', 'confirm', 'arrive', 'reschedule', 'noshow', 'cancel', 'open']);
    expect(primaryAction(bookingActions({ status: 'PENDING', ...base }, true))?.id).toBe('confirm');
  });

  it('keeps a confirmed visit unconfirmed-free and offers arrival instead', () => {
    const ids = bookingActions({ status: 'CONFIRMED', ...base }, true).map((action) => action.id);
    expect(ids).not.toContain('confirm');
    expect(ids).toContain('arrive');
    expect(primaryAction(bookingActions({ status: 'CONFIRMED', ...base }, true))?.id).toBe('arrive');
  });

  it('hides call without a phone and blocks mutations without permission', () => {
    expect(bookingActions({ status: 'PENDING', client: {}, guestPhone: null }, true).some((action) => action.id === 'call')).toBe(false);
    expect(bookingActions({ status: 'PENDING', ...base }, false).map((action) => action.id)).toEqual(['call', 'open']);
  });

  it('does not treat arrived, no-show or cancelled as an open visit', () => {
    expect(bookingActions({ status: 'ARRIVED', ...base }, true).map((action) => action.id)).toEqual(['call', 'open']);
    expect(bookingActions({ status: 'NO_SHOW', ...base }, true).map((action) => action.id)).toEqual(['call', 'cancel', 'open']);
    expect(bookingActions({ status: 'CANCELLED', ...base }, true).map((action) => action.id)).toEqual(['call', 'open']);
  });
});
