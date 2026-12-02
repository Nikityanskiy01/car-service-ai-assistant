import { useEffect, useId, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { CalendarDays, ChevronRight, CircleAlert, MoreHorizontal, Phone } from 'lucide-react';
import { patchBooking } from '../../../../api/dashboard';
import type { ServiceBooking } from '../../../../types/dashboard';
import { HintLabel, HintTooltip } from '../../help/HintLabel';
import { ConfirmDialog } from '../../../ui/ConfirmDialog';
import { useToast } from '../../../ui/toastContext';
import { bookingActions, primaryAction, type BookingAction } from './bookingActions';
import {
  bookingCustomer,
  bookingPhone,
  bookingPurpose,
  bookingStatusHint,
  bookingStatusLabel,
  CLARIFY_HINT,
  bookingVehicle,
  countdownLabel,
  formatServiceDayLabel,
  formatServiceTime,
  ruCount,
  splitAgenda,
  statusTone,
  isUnresolvedPastStatus,
} from './serviceTime';

type Props = {
  todayBookings: ServiceBooking[];
  calendarPath: string;
  canManage: boolean;
  loadError?: string | null;
  onOpenBooking: (booking: ServiceBooking) => void;
  onBookingChanged?: (booking: ServiceBooking) => void;
};

type DestructiveStatus = 'NO_SHOW' | 'CANCELLED';

function useNow(everyMs = 15_000) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const tick = () => setNow(Date.now());
    const timer = window.setInterval(tick, everyMs);
    const onVisible = () => {
      if (document.visibilityState === 'visible') tick();
    };
    document.addEventListener('visibilitychange', onVisible);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, [everyMs]);
  return now;
}

export function DeskSchedule({
  todayBookings,
  calendarPath,
  canManage,
  loadError,
  onOpenBooking,
  onBookingChanged,
}: Props) {
  const now = useNow();
  const { success, error: toastError } = useToast();
  const [pastOpen, setPastOpen] = useState(() =>
    typeof window === 'undefined' ? false : !window.matchMedia('(max-width: 1279px)').matches,
  );
  const [overrides, setOverrides] = useState<Record<string, ServiceBooking>>({});
  const [menuFor, setMenuFor] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [pendingDestructive, setPendingDestructive] = useState<{ booking: ServiceBooking; status: DestructiveStatus } | null>(null);
  const bookings = todayBookings.map((booking) => overrides[booking.id] ?? booking);
  const agenda = splitAgenda(bookings, now);
  const pastPanelId = useId();

  useEffect(() => {
    setOverrides({});
  }, [todayBookings]);

  async function applyStatus(booking: ServiceBooking, status: 'CONFIRMED' | 'ARRIVED' | DestructiveStatus) {
    setBusyId(booking.id);
    try {
      const updated = await patchBooking(booking.id, { status });
      setOverrides((current) => ({ ...current, [updated.id]: updated }));
      onBookingChanged?.(updated);
      success(
        status === 'CONFIRMED'
          ? 'Запись подтверждена'
          : status === 'ARRIVED'
            ? 'Отмечен приезд клиента'
            : status === 'NO_SHOW'
              ? 'Отмечена неявка'
              : 'Запись отменена',
      );
    } catch (error) {
      toastError(error instanceof Error ? error.message : 'Не удалось изменить статус записи');
    } finally {
      setBusyId(null);
      setPendingDestructive(null);
      setMenuFor(null);
    }
  }

  function runAction(booking: ServiceBooking, action: BookingAction) {
    if (action.id === 'open' || action.id === 'reschedule') {
      setMenuFor(null);
      onOpenBooking(booking);
      return;
    }
    if (action.id === 'confirm') {
      void applyStatus(booking, 'CONFIRMED');
      return;
    }
    if (action.id === 'arrive') {
      void applyStatus(booking, 'ARRIVED');
      return;
    }
    if (action.id === 'noshow' || action.id === 'cancel') {
      setMenuFor(null);
      setPendingDestructive({ booking, status: action.id === 'noshow' ? 'NO_SHOW' : 'CANCELLED' });
    }
  }

  return (
    <section className="desk-panel desk-schedule" aria-labelledby="desk-schedule-title" data-testid="desk-schedule">
      <div className="agenda-head">
        <h2 id="desk-schedule-title">Расписание</h2>
        <Link className="agenda-cal" to={calendarPath} aria-label="Открыть календарь">
          <CalendarDays size={16} aria-hidden />
        </Link>
      </div>
      <p className="agenda-date">{formatServiceDayLabel(new Date(now))}</p>
      <dl className="agenda-stats">
        <dt>
          <HintLabel hint="Все записи на сегодня, кроме отменённых.">Всего визитов</HintLabel>
        </dt>
        <dd>{agenda.total}</dd>
        <dt>
          <HintLabel hint="Только статус «Подтверждена». Приехавшие и неявка сюда не входят.">Подтверждены</HintLabel>
        </dt>
        <dd className="is-confirmed">{agenda.confirmed}</dd>
        <dt>
          <HintLabel hint="Только статус «Ждёт подтверждения».">Ждут подтверждения</HintLabel>
        </dt>
        <dd className="is-waiting">{agenda.waiting}</dd>
      </dl>

      {loadError && todayBookings.length === 0 ? (
        <p className="agenda-note" role="alert">
          Не удалось загрузить расписание. {loadError}
        </p>
      ) : agenda.total === 0 ? (
        <p className="agenda-note">На сегодня записей нет</p>
      ) : (
        <div className="agenda-timeline">
          {agenda.past.length > 0 ? (
            <div className="agenda-past">
              <button
                type="button"
                className="agenda-past-toggle"
                aria-expanded={pastOpen}
                aria-controls={pastPanelId}
                onClick={() => setPastOpen((open) => !open)}
              >
                <ChevronRight size={16} aria-hidden />
                <span>Прошедшее время</span>
                <span className="agenda-past-count">· {agenda.past.length}</span>
              </button>
              {!pastOpen && agenda.unresolvedPast > 0 ? (
                <p className="agenda-unresolved">
                  <CircleAlert size={14} aria-hidden />
                  <span>{ruCount(agenda.unresolvedPast, 'требует уточнения', 'требуют уточнения', 'требуют уточнения')}</span>
                </p>
              ) : null}
              {pastOpen ? (
                <div id={pastPanelId} className="agenda-past-list">
                  {agenda.past.map((booking) => (
                    <VisitRow
                      key={booking.id}
                      booking={booking}
                      unresolved
                      menuOpen={menuFor === booking.id}
                      busy={busyId === booking.id}
                      canManage={canManage}
                      onToggleMenu={() => setMenuFor((current) => (current === booking.id ? null : booking.id))}
                      onOpen={onOpenBooking}
                      onAction={runAction}
                    />
                  ))}
                </div>
              ) : (
                <div id={pastPanelId} hidden />
              )}
            </div>
          ) : null}

          <div className="agenda-now" data-testid="agenda-now">
            <time dateTime={new Date(now).toISOString()}>{formatServiceTime(now)}</time>
            <span aria-hidden="true" />
            <span>Сейчас</span>
          </div>

          {agenda.next ? (
            <NextVisit
              booking={agenda.next}
              now={now}
              menuOpen={menuFor === agenda.next.id}
              busy={busyId === agenda.next.id}
              canManage={canManage}
              onToggleMenu={() => setMenuFor((current) => (current === agenda.next?.id ? null : agenda.next?.id ?? null))}
              onOpen={onOpenBooking}
              onAction={runAction}
            />
          ) : agenda.later.length === 0 ? (
            <p className="agenda-note">Ближайших записей нет</p>
          ) : null}

          {agenda.later.map((booking) => (
            <VisitRow
              key={booking.id}
              booking={booking}
              menuOpen={menuFor === booking.id}
              busy={busyId === booking.id}
              canManage={canManage}
              onToggleMenu={() => setMenuFor((current) => (current === booking.id ? null : booking.id))}
              onOpen={onOpenBooking}
              onAction={runAction}
            />
          ))}
        </div>
      )}

      <ConfirmDialog
        open={Boolean(pendingDestructive)}
        title={pendingDestructive?.status === 'CANCELLED' ? 'Отменить запись?' : 'Отметить неявку?'}
        text={
          pendingDestructive?.status === 'CANCELLED'
            ? 'Запись будет отменена. Клиент получит уведомление.'
            : 'Статус записи изменится на «Не приехал».'
        }
        confirmLabel={pendingDestructive?.status === 'CANCELLED' ? 'Отменить запись' : 'Отметить неявку'}
        onCancel={() => setPendingDestructive(null)}
        onConfirm={() => {
          if (pendingDestructive) void applyStatus(pendingDestructive.booking, pendingDestructive.status);
        }}
      />
    </section>
  );
}

function VisitFacts({ booking }: { booking: ServiceBooking }) {
  const vehicle = bookingVehicle(booking);
  const purpose = bookingPurpose(booking);
  const meta = [vehicle, purpose].filter(Boolean).join(' · ');
  return (
    <span className="agenda-copy">
      <strong>{bookingCustomer(booking)}</strong>
      {meta ? <span className="agenda-meta">{meta}</span> : null}
    </span>
  );
}

function StatusHint({ status }: { status: string }) {
  return (
    <HintTooltip hint={bookingStatusHint(status)} side="top">
      <button type="button" className={`agenda-status hint-term is-${statusTone(status)}`}>
        {bookingStatusLabel(status)}
      </button>
    </HintTooltip>
  );
}

function ClarifyHint() {
  return (
    <HintTooltip hint={CLARIFY_HINT} side="top">
      <button type="button" className="agenda-clarify hint-term">
        Требует уточнения
      </button>
    </HintTooltip>
  );
}

function VisitRow({
  booking,
  unresolved = false,
  menuOpen,
  busy,
  canManage,
  onToggleMenu,
  onOpen,
  onAction,
}: {
  booking: ServiceBooking;
  unresolved?: boolean;
  menuOpen: boolean;
  busy: boolean;
  canManage: boolean;
  onToggleMenu: () => void;
  onOpen: (booking: ServiceBooking) => void;
  onAction: (booking: ServiceBooking, action: BookingAction) => void;
}) {
  return (
    <div className={`agenda-row${unresolved ? ' is-past' : ''}`} data-booking-id={booking.id}>
      <button type="button" className="agenda-open" onClick={() => onOpen(booking)}>
        <time dateTime={booking.preferredAt} data-agenda-time={booking.preferredAt}>
          {formatServiceTime(booking.preferredAt)}
        </time>
        <VisitFacts booking={booking} />
      </button>
      <div className="agenda-flags">
        <StatusHint status={booking.status} />
        {unresolved && isUnresolvedPastStatus(booking.status) ? <ClarifyHint /> : null}
      </div>
      <ActionMenu
        booking={booking}
        open={menuOpen}
        busy={busy}
        canManage={canManage}
        onToggle={onToggleMenu}
        onAction={onAction}
      />
    </div>
  );
}

function NextVisit({
  booking,
  now,
  menuOpen,
  busy,
  canManage,
  onToggleMenu,
  onOpen,
  onAction,
}: {
  booking: ServiceBooking;
  now: number;
  menuOpen: boolean;
  busy: boolean;
  canManage: boolean;
  onToggleMenu: () => void;
  onOpen: (booking: ServiceBooking) => void;
  onAction: (booking: ServiceBooking, action: BookingAction) => void;
}) {
  const actions = bookingActions(booking, canManage);
  const primary = primaryAction(actions);
  const phone = bookingPhone(booking);
  const vehicle = bookingVehicle(booking);
  const purpose = bookingPurpose(booking);
  const meta = [vehicle, purpose].filter(Boolean).join(' · ');
  return (
    <article className="agenda-next" data-testid="agenda-next" data-booking-id={booking.id}>
      <button type="button" className="agenda-next-open" onClick={() => onOpen(booking)}>
        <span className="agenda-next-kicker">Ближайшая запись</span>
        <span className="agenda-next-clock">
          <time dateTime={booking.preferredAt} data-agenda-time={booking.preferredAt}>
            {formatServiceTime(booking.preferredAt)}
          </time>
          <em>{countdownLabel(booking.preferredAt, now)}</em>
        </span>
        <strong>{bookingCustomer(booking)}</strong>
        {meta ? <span className="agenda-meta">{meta}</span> : null}
      </button>
      <div className="agenda-flags">
        <StatusHint status={booking.status} />
      </div>
      <div className="agenda-actions">
        {phone ? (
          <a className="agenda-icon-btn" href={`tel:${phone.replace(/[^\d+]/g, '')}`} aria-label={`Позвонить, ${bookingCustomer(booking)}`}>
            <Phone size={16} aria-hidden />
          </a>
        ) : null}
        {primary ? (
          <button type="button" className="agenda-primary" disabled={busy} onClick={() => onAction(booking, primary)}>
            {primary.label}
          </button>
        ) : null}
        <ActionMenu
          booking={booking}
          open={menuOpen}
          busy={busy}
          canManage={canManage}
          hideIds={new Set<BookingAction['id']>([...(phone ? ['call' as const] : []), ...(primary ? [primary.id] : [])])}
          onToggle={onToggleMenu}
          onAction={onAction}
        />
      </div>
    </article>
  );
}

function ActionMenu({
  booking,
  open,
  busy,
  canManage,
  hideIds,
  onToggle,
  onAction,
}: {
  booking: ServiceBooking;
  open: boolean;
  busy: boolean;
  canManage: boolean;
  hideIds?: Set<BookingAction['id']>;
  onToggle: () => void;
  onAction: (booking: ServiceBooking, action: BookingAction) => void;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const actions = bookingActions(booking, canManage).filter((action) => !hideIds?.has(action.id) && action.id !== 'call');
  useEffect(() => {
    if (!open) return undefined;
    function onPointer(event: MouseEvent) {
      if (!ref.current?.contains(event.target as Node)) onToggle();
    }
    function onKey(event: KeyboardEvent) {
      if (event.key === 'Escape') onToggle();
    }
    document.addEventListener('mousedown', onPointer);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onPointer);
      document.removeEventListener('keydown', onKey);
    };
  }, [open, onToggle]);

  if (actions.length === 0) return null;

  return (
    <div className="agenda-menu" ref={ref}>
      <button
        type="button"
        className="agenda-icon-btn"
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label={`Действия, ${bookingCustomer(booking)}`}
        disabled={busy}
        onClick={onToggle}
      >
        <MoreHorizontal size={16} aria-hidden />
      </button>
      {open ? (
        <div className="agenda-menu-pop" role="menu">
          {actions.map((action) => (
            <button
              key={action.id}
              type="button"
              role="menuitem"
              className={action.destructive ? 'is-danger' : undefined}
              onClick={() => onAction(booking, action)}
            >
              {action.label}
            </button>
          ))}
        </div>
      ) : null}
    </div>
  );
}
