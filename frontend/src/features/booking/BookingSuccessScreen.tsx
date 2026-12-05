import { CircleCheck } from 'lucide-react';
import { useEffect, useRef } from 'react';
import { Link } from 'react-router-dom';
import { clearBookingSuccess, type BookingSuccessView } from './bookingSuccess';

type Row = { label: string; value: string };

function buildRows(view: BookingSuccessView): Row[] {
  const rows: Row[] = [{ label: 'Номер заявки', value: `№${view.requestNumber}` }];
  if (view.serviceLabel) rows.push({ label: 'Услуга', value: view.serviceLabel });
  if (view.preferredAtLabel && view.preferredAtLabel !== '—') {
    rows.push({ label: 'Дата и время', value: view.preferredAtLabel });
  }
  if (view.vehicleLabel) rows.push({ label: 'Автомобиль', value: view.vehicleLabel });
  if (view.phoneLabel) rows.push({ label: 'Телефон', value: view.phoneLabel });
  rows.push({ label: 'Статус', value: view.statusLabel });
  return rows;
}

type BookingSuccessScreenProps = {
  view: BookingSuccessView;
  onNewBooking?: () => void;
};

export function BookingSuccessScreen({ view, onNewBooking }: BookingSuccessScreenProps) {
  const titleRef = useRef<HTMLHeadingElement>(null);

  useEffect(() => {
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    try {
      window.scrollTo({ top: 0, behavior: reduce ? 'auto' : 'smooth' });
    } catch {
      /* jsdom and some embedded webviews omit scrollTo */
    }
    const frame = requestAnimationFrame(() => titleRef.current?.focus());
    return () => cancelAnimationFrame(frame);
  }, []);

  const rows = buildRows(view);

  return (
    <section className="booking-success fm-card fm-card-static" aria-labelledby="booking-success-title">
      <div className="booking-success__hero">
        <span className="booking-success__icon" aria-hidden="true">
          <CircleCheck size={28} strokeWidth={2} />
        </span>
        <h2 id="booking-success-title" ref={titleRef} tabIndex={-1}>
          {view.headline}
        </h2>
        <p className="booking-success__lead">{view.lead}</p>
      </div>

      <dl className="booking-success__panel">
        {rows.map((row) => (
          <div key={row.label}>
            <dt>{row.label}</dt>
            <dd>{row.value}</dd>
          </div>
        ))}
      </dl>

      <p
        className={`booking-success__note${view.status === 'PENDING' ? '' : ' booking-success__note-muted'}`}
        role="note"
      >
        {view.statusHint}
      </p>

      <div className="booking-success__actions">
        <Link className="fm-btn fm-btn-primary" to="/" onClick={() => clearBookingSuccess()}>
          Вернуться на главную
        </Link>
        {onNewBooking ? (
          <button type="button" className="fm-btn fm-btn-ghost booking-success__new" onClick={onNewBooking}>
            Оформить новую запись
          </button>
        ) : null}
      </div>
    </section>
  );
}