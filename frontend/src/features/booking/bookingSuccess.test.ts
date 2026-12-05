import { describe, expect, it } from 'vitest';
import { buildBookingSuccessView } from './bookingSuccess';

describe('buildBookingSuccessView', () => {
  it('uses pending headline and parses service from notes', () => {
    const view = buildBookingSuccessView(
      {
        id: 'aaaabbbb-cccc-dddd-eeee-ffffffffffff',
        status: 'PENDING',
        preferredAt: '2026-07-12T09:30:00.000Z',
        guestPhone: '79991112233',
        notes: 'Услуга: Замена масла\n\nToyota Camry',
      },
      { serviceTitle: 'Диагностика' },
    );
    expect(view.headline).toBe('Заявка на запись принята');
    expect(view.serviceLabel).toBe('Диагностика');
    expect(view.statusLabel).toBe('Ожидает подтверждения');
    expect(view.requestNumber).toBe('AAAAFFFF');
  });

  it('uses confirmed headline when status is confirmed', () => {
    const view = buildBookingSuccessView({
      id: 'booking-confirmed',
      status: 'CONFIRMED',
      preferredAt: '2026-07-12T09:30:00.000Z',
    });
    expect(view.headline).toBe('Вы успешно записались!');
  });
});