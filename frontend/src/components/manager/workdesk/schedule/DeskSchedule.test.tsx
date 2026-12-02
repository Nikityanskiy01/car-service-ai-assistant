import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { TooltipProvider } from '../../../console/ui/tooltip';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { ServiceBooking } from '../../../../types/dashboard';
import { DeskSchedule } from './DeskSchedule';

vi.mock('../../../../api/dashboard', () => ({
  patchBooking: vi.fn(),
}));

import { patchBooking } from '../../../../api/dashboard';

function booking(partial: Partial<ServiceBooking> & Pick<ServiceBooking, 'id' | 'status' | 'preferredAt'>): ServiceBooking {
  return {
    guestName: 'Клиент',
    guestPhone: '79001112233',
    serviceName: 'Диагностика',
    vehicle: { id: 'v', make: 'Hyundai', model: 'Solaris' },
    ...partial,
  };
}

const now = Date.now();

function renderSchedule(bookings: ServiceBooking[], canManage = true) {
  const onOpenBooking = vi.fn();
  const onBookingChanged = vi.fn();
  render(
    <MemoryRouter>
      <TooltipProvider delayDuration={0}>
        <DeskSchedule
          todayBookings={bookings}
          calendarPath="/dashboard/manager/calendar"
          canManage={canManage}
          onOpenBooking={onOpenBooking}
          onBookingChanged={onBookingChanged}
        />
      </TooltipProvider>
    </MemoryRouter>,
  );
  return { onOpenBooking, onBookingChanged };
}

describe('DeskSchedule', () => {
  beforeEach(() => {
    vi.mocked(patchBooking).mockReset();
  });

  it('shows one next visit, live countdown, counts and a current-time marker', async () => {
    renderSchedule([
      booking({
        id: 'past',
        status: 'PENDING',
        preferredAt: new Date(now - 60 * 60_000).toISOString(),
        guestName: 'Денис Макаров',
      }),
      booking({
        id: 'next',
        status: 'PENDING',
        preferredAt: new Date(now + 50 * 60_000).toISOString(),
        guestName: 'Владимир Попов',
        vehicle: { id: 'bmw', make: 'BMW', model: 'X5' },
        serviceName: 'Плановое ТО',
      }),
      booking({
        id: 'later',
        status: 'CONFIRMED',
        preferredAt: new Date(now + 3 * 60 * 60_000).toISOString(),
        guestName: 'Ксения Белова',
      }),
    ]);

    expect(screen.getAllByRole('term').map((node) => node.textContent)).toEqual([
      'Всего визитов',
      'Подтверждены',
      'Ждут подтверждения',
    ]);
    expect(screen.getAllByRole('definition').map((node) => node.textContent)).toEqual(['3', '1', '2']);
    expect(screen.getAllByText('Владимир Попов')).toHaveLength(1);
    expect(screen.getByText(/Через \d+ мин/)).toBeInTheDocument();
    expect(screen.getByTestId('agenda-now')).toHaveTextContent('Сейчас');
    expect(screen.getAllByText('Ждёт подтверждения').length).toBeGreaterThan(0);
    expect(screen.getByRole('link', { name: 'Открыть календарь' })).toHaveAttribute('href', '/dashboard/manager/calendar');
    const user = userEvent.setup();
    await user.hover(screen.getAllByRole('button', { name: 'Ждёт подтверждения' })[0]);
    expect(await screen.findByRole('tooltip')).toHaveTextContent('не подтверждено');
  });

  it('keeps unresolved past visits discoverable while collapsed', () => {
    window.matchMedia = vi.fn().mockImplementation((query: string) => ({
      matches: String(query).includes('max-width'),
      media: query,
      onchange: null,
      addListener: () => {},
      removeListener: () => {},
      addEventListener: () => {},
      removeEventListener: () => {},
      dispatchEvent: () => false,
    }));
    renderSchedule([
      booking({ id: 'past', status: 'CONFIRMED', preferredAt: new Date(now - 30 * 60_000).toISOString(), guestName: 'Артём Соколов' }),
      booking({ id: 'next', status: 'PENDING', preferredAt: new Date(now + 20 * 60_000).toISOString(), guestName: 'Гость 23', guestPhone: '' }),
    ]);
    expect(screen.getByRole('button', { name: /Прошедшее время/ })).toHaveAttribute('aria-expanded', 'false');
    expect(screen.getByText('1 требует уточнения')).toBeInTheDocument();
    expect(screen.queryByText('Артём Соколов')).not.toBeInTheDocument();
  });

  it('opens the booking from the row and confirms only after the API succeeds', async () => {
    const user = userEvent.setup();
    vi.mocked(patchBooking).mockResolvedValue(
      booking({
        id: 'next',
        status: 'CONFIRMED',
        preferredAt: new Date(now + 40 * 60_000).toISOString(),
        guestName: 'Владимир Попов',
      }),
    );
    const { onOpenBooking, onBookingChanged } = renderSchedule([
      booking({
        id: 'next',
        status: 'PENDING',
        preferredAt: new Date(now + 40 * 60_000).toISOString(),
        guestName: 'Владимир Попов',
      }),
    ]);
    await user.click(screen.getByRole('button', { name: /Ближайшая запись/ }));
    expect(onOpenBooking).toHaveBeenCalledWith(expect.objectContaining({ id: 'next' }));
    await user.click(screen.getByRole('button', { name: 'Подтвердить' }));
    await waitFor(() => expect(onBookingChanged).toHaveBeenCalledWith(expect.objectContaining({ status: 'CONFIRMED' })));
    expect(patchBooking).toHaveBeenCalledWith('next', { status: 'CONFIRMED' });
  });

  it('does not toast success when the API rejects', async () => {
    const user = userEvent.setup();
    vi.mocked(patchBooking).mockRejectedValue(new Error('Слот недоступен'));
    const { onBookingChanged } = renderSchedule([
      booking({ id: 'next', status: 'PENDING', preferredAt: new Date(now + 15 * 60_000).toISOString(), guestName: 'Гость 23' }),
    ]);
    await user.click(screen.getByRole('button', { name: 'Подтвердить' }));
    await waitFor(() => expect(patchBooking).toHaveBeenCalledWith('next', { status: 'CONFIRMED' }));
    await waitFor(() => expect(screen.getByRole('button', { name: 'Подтвердить' })).toBeEnabled());
    expect(onBookingChanged).not.toHaveBeenCalled();
  });

  it('asks before a destructive action and keeps an empty day honest', async () => {
    const user = userEvent.setup();
    const { unmount } = render(
      <MemoryRouter>
        <TooltipProvider>
          <DeskSchedule todayBookings={[]} calendarPath="/dashboard/manager/calendar" canManage onOpenBooking={vi.fn()} />
        </TooltipProvider>
      </MemoryRouter>,
    );
    expect(screen.getByText('На сегодня записей нет')).toBeInTheDocument();
    unmount();

    renderSchedule([
      booking({ id: 'next', status: 'CONFIRMED', preferredAt: new Date(now + 15 * 60_000).toISOString(), guestName: 'Ксения Белова', guestPhone: '' }),
    ]);
    await user.click(screen.getByRole('button', { name: 'Действия, Ксения Белова' }));
    await user.click(screen.getByRole('menuitem', { name: 'Отменить запись' }));
    expect(screen.getByRole('dialog', { name: 'Отменить запись?' })).toBeInTheDocument();
    expect(patchBooking).not.toHaveBeenCalled();
  });
});
