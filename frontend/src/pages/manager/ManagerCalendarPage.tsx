import { useCallback, useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { CalendarPlus, ChevronLeft, ChevronRight, RefreshCw } from 'lucide-react';
import { useQuery } from '@tanstack/react-query';
import { getCachedUser } from '../../api/client';
import { listStaffBookings } from '../../api/dashboard';
import {
  BookingCalendar,
  BookingCalendarLegend,
  BookingEventCard,
} from '../../components/requests/BookingCalendar';
import { BookingDrawer } from '../../components/requests/BookingDrawer';
import { AssignBookingDrawer } from '../../components/requests/AssignBookingDrawer';
import { Button } from '../../components/ui/Button';
import { managerZonePaths } from '../../config/managerPaths';
import { HintTooltip } from '../../components/manager/help/HintLabel';
import { usePageMeta } from '../../hooks/usePageMeta';
import {
  addDays,
  daysInRange,
  formatRangeLabel,
  isoDay,
  isSameLocalDay,
  startOfLocalDay,
} from '../../lib/calendarDays';
import { useProductConfig } from '../../config/ProductConfigProvider';
import type { ServiceBooking } from '../../types/dashboard';

type ManagerCalendarPageProps = {
  adminZone?: boolean;
};

type CalendarFilter = 'all' | 'today' | 'mine' | 'with-request' | 'unconfirmed';
type CalendarView = 'day' | 'week' | 'list';

const OPEN_STATUSES = ['PENDING', 'CONFIRMED'];

const FILTERS: { id: CalendarFilter; label: string; hint: string }[] = [
  { id: 'all', label: 'Все', hint: 'Все записи в выбранном диапазоне' },
  { id: 'today', label: 'Сегодня', hint: 'Только визиты на сегодня' },
  { id: 'mine', label: 'Мои', hint: 'Записи по заявкам, которые назначены на вас' },
  { id: 'unconfirmed', label: 'Без подтверждения', hint: 'Клиент ещё не подтвердил, что приедет' },
  { id: 'with-request', label: 'С заявкой', hint: 'Есть обращение в очереди, не свободный слот' },
];

const VIEWS: { id: CalendarView; label: string }[] = [
  { id: 'day', label: 'День' },
  { id: 'week', label: 'Неделя' },
  { id: 'list', label: 'Список' },
];

export function ManagerCalendarPage({ adminZone = false }: ManagerCalendarPageProps) {
  usePageMeta({
    title: adminZone ? 'Записи — операции' : 'Календарь',
    description: 'Записи на обслуживание.',
  });

  const paths = managerZonePaths(adminZone);
  const { serviceBays } = useProductConfig();
  const [searchParams, setSearchParams] = useSearchParams();
  const [selected, setSelected] = useState<ServiceBooking | null>(null);
  const [createOpen, setCreateOpen] = useState(searchParams.get('create') === '1');
  const managerId = getCachedUser()?.id;

  const view = (searchParams.get('view') as CalendarView | null) || (typeof window !== 'undefined' && window.matchMedia('(max-width: 720px)').matches ? 'day' : 'week');
  const calendarFilter = (searchParams.get('filter') as CalendarFilter | null) || 'all';
  const dateParam = searchParams.get('date');
  const [rangeStart, setRangeStart] = useState(() =>
    dateParam ? startOfLocalDay(new Date(`${dateParam}T00:00:00`)) : startOfLocalDay(new Date()),
  );

  const bookingsQuery = useQuery({
    queryKey: ['manager-bookings'],
    queryFn: listStaffBookings,
    refetchInterval: 90_000,
    refetchIntervalInBackground: false,
  });
  const bookings = bookingsQuery.data ?? [];
  const loading = bookingsQuery.isPending && !bookingsQuery.data;
  const error = bookingsQuery.error instanceof Error ? bookingsQuery.error.message : null;

  const load = useCallback(async () => {
    await bookingsQuery.refetch();
  }, [bookingsQuery]);

  function patchCalendar(next: { view?: CalendarView; filter?: CalendarFilter; date?: string; create?: string }) {
    setSearchParams(
      (current) => {
        const params = new URLSearchParams(current);
        if (next.view) params.set('view', next.view);
        if (next.filter) params.set('filter', next.filter);
        if (next.date) params.set('date', next.date);
        if (next.create === '1') params.set('create', '1');
        if (next.create === '') params.delete('create');
        return params;
      },
      { replace: true },
    );
  }

  useEffect(() => {
    if (searchParams.get('create') === '1') setCreateOpen(true);
  }, [searchParams]);

  useEffect(() => {
    patchCalendar({ view, date: isoDay(rangeStart), filter: calendarFilter });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const today = startOfLocalDay(new Date());
  const rangeDays = view === 'day' ? 1 : 7;
  const isCurrentRange = rangeStart.getTime() === today.getTime();

  const filteredBookings = useMemo(() => {
    let list = bookings;
    if (calendarFilter === 'today') {
      list = list.filter((booking) => isSameLocalDay(new Date(booking.preferredAt), today));
    }
    if (calendarFilter === 'mine' && managerId) {
      list = list.filter((booking) => booking.serviceRequest?.assignedManagerId === managerId);
    }
    if (calendarFilter === 'with-request') {
      list = list.filter((booking) => Boolean(booking.serviceRequestId));
    }
    if (calendarFilter === 'unconfirmed') {
      list = list.filter((booking) => booking.status === 'PENDING');
    }
    return [...list].sort((a, b) => a.preferredAt.localeCompare(b.preferredAt));
  }, [bookings, calendarFilter, managerId, today]);

  const stats = useMemo(() => {
    const now = Date.now();
    return {
      today: bookings.filter((booking) => isSameLocalDay(new Date(booking.preferredAt), today)).length,
      pending: bookings.filter((booking) => booking.status === 'PENDING').length,
      upcoming: bookings.filter(
        (booking) =>
          OPEN_STATUSES.includes(booking.status) && new Date(booking.preferredAt).getTime() > now,
      ).length,
    };
  }, [bookings, today]);

  const weekDays = useMemo(() => daysInRange(rangeStart, 7), [rangeStart]);

  const capacityByDay = useMemo(() => {
    const map = new Map<string, number>();
    for (const booking of filteredBookings) {
      const key = isoDay(new Date(booking.preferredAt));
      map.set(key, (map.get(key) || 0) + 1);
    }
    return map;
  }, [filteredBookings]);

  const dayCapacity = serviceBays * 12;

  function applyUpdatedBooking(updated: ServiceBooking) {
    setSelected(updated);
    void load();
  }

  function shiftRange(amount: number) {
    const next = addDays(rangeStart, amount);
    setRangeStart(next);
    patchCalendar({ date: isoDay(next) });
  }

  function goToday() {
    const todayStart = startOfLocalDay(new Date());
    setRangeStart(todayStart);
    patchCalendar({ date: isoDay(todayStart), view: 'day', filter: calendarFilter === 'today' ? 'today' : calendarFilter });
  }

  function openDay(date: Date) {
    const next = startOfLocalDay(date);
    setRangeStart(next);
    patchCalendar({ view: 'day', date: isoDay(next) });
  }

  function scrollToDay(date: Date) {
    const node = document.getElementById(`cal-day-${isoDay(date)}`);
    node?.scrollIntoView({ inline: 'start', block: 'nearest' });
  }

  return (
    <div className="calendar-page">
      <div className="calendar-toolbar">
        <div className="row gap-sm">
          <Button type="button" variant="ghost" onClick={() => void load()}>
            <RefreshCw size={16} />
            Обновить
          </Button>
          <Button
            type="button"
            className="btn btn-primary"
            onClick={() => {
              setCreateOpen(true);
              patchCalendar({ create: '1' });
            }}
          >
            <CalendarPlus size={16} />
            Создать запись
          </Button>
        </div>
      </div>

      {error ? (
        <div className="error-text" role="alert">
          <p>Не удалось загрузить записи. {error}</p>
          <Button type="button" variant="secondary" onClick={() => void load()}>
            Повторить
          </Button>
        </div>
      ) : null}

      {loading ? (
        <div aria-busy="true">
          <div className="skeleton calendar-stat-row" />
          <div className="skeleton" style={{ minHeight: '16rem', marginTop: '0.75rem' }} />
        </div>
      ) : null}

      {!loading && !error ? (
        <>
          <div className="calendar-stat-row">
            <div>
              <span className="muted">Сегодня</span>
              <strong className="tnum">{stats.today}</strong>
            </div>
            <div>
              <span className="muted">Ждут подтверждения</span>
              <strong className="tnum">{stats.pending}</strong>
            </div>
            <div>
              <span className="muted">Впереди</span>
              <strong className="tnum">{stats.upcoming}</strong>
            </div>
          </div>

          <div className="calendar-controls">
            <div className="queue-status-pills" role="toolbar" aria-label="Фильтр записей">
              {FILTERS.map((item) => (
                <HintTooltip key={item.id} hint={item.hint}>
                  <button
                    type="button"
                    className={`queue-status-pill${calendarFilter === item.id ? ' is-active' : ''}`}
                    aria-pressed={calendarFilter === item.id}
                    onClick={() => {
                      if (item.id === 'today') {
                        const todayStart = startOfLocalDay(new Date());
                        setRangeStart(todayStart);
                        patchCalendar({ filter: 'today', view: 'day', date: isoDay(todayStart) });
                        return;
                      }
                      patchCalendar({ filter: item.id });
                    }}
                  >
                    {item.label}
                  </button>
                </HintTooltip>
              ))}
            </div>
            <div className="queue-status-pills" role="toolbar" aria-label="Вид календаря">
              {VIEWS.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  className={`queue-status-pill${view === item.id ? ' is-active' : ''}`}
                  aria-pressed={view === item.id}
                  onClick={() => patchCalendar({ view: item.id })}
                >
                  {item.label}
                </button>
              ))}
            </div>
          </div>

          {view !== 'list' ? (
            <div className="calendar-range-nav">
              <Button
                type="button"
                variant="ghost"
                aria-label={view === 'day' ? 'Предыдущий день' : 'Предыдущие 7 дней'}
                onClick={() => shiftRange(-rangeDays)}
              >
                <ChevronLeft size={18} />
              </Button>
              <div className="calendar-range-copy">
                <strong>{formatRangeLabel(rangeStart, rangeDays)}</strong>
                {isCurrentRange ? null : (
                  <button type="button" className="calendar-today-link" onClick={goToday}>
                    К сегодня
                  </button>
                )}
              </div>
              <Button
                type="button"
                variant="ghost"
                aria-label={view === 'day' ? 'Следующий день' : 'Следующие 7 дней'}
                onClick={() => shiftRange(rangeDays)}
              >
                <ChevronRight size={18} />
              </Button>
            </div>
          ) : null}

          <BookingCalendarLegend />

          {view === 'week' ? (
            <>
              <section className="calendar-capacity" aria-label="Загрузка на 7 дней">
                <header className="booking-day-header">
                  <HintTooltip hint="Высокий столбик — плотный день. Нажмите день, чтобы прокрутить сетку.">
                    <h4>Загрузка на 7 дней</h4>
                  </HintTooltip>
                  <span className="muted tnum">ёмкость: {serviceBays} {serviceBays === 1 ? 'пост' : 'поста'} × 12 ч</span>
                </header>
                <div className="booking-capacity-row">
                  {weekDays.map((day) => {
                    const key = isoDay(day);
                    const count = capacityByDay.get(key) || 0;
                    const pct = Math.min(100, Math.round((count / dayCapacity) * 100));
                    const todayBar = isSameLocalDay(day, today);
                    return (
                      <button
                        key={key}
                        type="button"
                        className={`booking-capacity-day${todayBar ? ' is-today' : ''}`}
                        onClick={() => scrollToDay(day)}
                        aria-label={`${day.toLocaleDateString('ru-RU', { weekday: 'long', day: 'numeric' })}: ${count} записей`}
                      >
                        <em className="tnum">{count}</em>
                        <div className="booking-capacity-bar">
                          <div
                            className="booking-capacity-fill"
                            style={{ height: `${Math.max(count ? 12 : 8, pct)}%`, opacity: todayBar ? 1 : 0.55 }}
                          />
                        </div>
                        <span className="muted">
                          {day.toLocaleDateString('ru-RU', { weekday: 'short', day: 'numeric' })}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </section>
              <BookingCalendar
                bookings={filteredBookings}
                onSelect={setSelected}
                startDate={rangeStart}
                dayCount={7}
                onOpenDay={openDay}
              />
            </>
          ) : null}

          {view === 'day' ? (
            <BookingCalendar
              bookings={filteredBookings}
              onSelect={setSelected}
              startDate={rangeStart}
              dayCount={1}
            />
          ) : null}

          {view === 'list' ? (
            <section>
              <header className="booking-day-header">
                <h4>Все записи</h4>
                <span className="muted tnum">{filteredBookings.length}</span>
              </header>
              {filteredBookings.length ? (
                <ul className="booking-week-list is-page">
                  {filteredBookings.map((booking) => (
                    <li key={booking.id}>
                      <BookingEventCard booking={booking} onSelect={setSelected} layout="row" showDate />
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="muted">Попробуйте другой фильтр.</p>
              )}
            </section>
          ) : null}
        </>
      ) : null}

      <BookingDrawer
        booking={selected}
        onClose={() => setSelected(null)}
        onUpdated={applyUpdatedBooking}
        showAudit={adminZone}
        requestBasePath={paths.requests}
      />
      <AssignBookingDrawer
        open={createOpen}
        request={null}
        onClose={() => {
          setCreateOpen(false);
          patchCalendar({ create: '' });
        }}
        onCreated={() => {
          setCreateOpen(false);
          patchCalendar({ create: '' });
          void load();
        }}
      />
    </div>
  );
}
