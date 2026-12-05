import { ArrowLeft, ExternalLink, Phone } from 'lucide-react';
import { Link } from 'react-router-dom';
import { formatPhoneDisplay } from '../../lib/phone';
import { UserAvatar } from '../ui/UserAvatar';

type Props = {
  customerName: string;
  vehicle?: string | null;
  statusLabel?: string;
  phone?: string | null;
  requestHref?: string;
  guestNote?: boolean;
  onBack?: () => void;
};

export function MessengerThreadHeader({
  customerName,
  vehicle,
  statusLabel,
  phone,
  requestHref,
  guestNote,
  onBack,
}: Props) {
  const tel = phone?.trim() || null;

  return (
    <header className="messenger-thread-header">
      {onBack ? (
        <button type="button" className="messenger-thread-back crm-btn crm-btn--ghost" onClick={onBack}>
          <ArrowLeft size={18} aria-hidden />
          Назад
        </button>
      ) : null}

      <UserAvatar name={customerName} size={40} className="messenger-thread-avatar" />

      <div className="messenger-thread-meta">
        <div className="messenger-thread-title-row">
          <h2 className="messenger-thread-name">{customerName}</h2>
          {statusLabel ? <span className="messenger-thread-status">{statusLabel}</span> : null}
        </div>
        <p className="messenger-thread-sub">
          {vehicle || 'Авто не указано'}
          {guestNote ? ' · гость без кабинета' : ''}
          {tel ? (
            <>
              {' · '}
              <a href={`tel:${tel}`} className="messenger-thread-phone">
                {formatPhoneDisplay(tel)}
              </a>
            </>
          ) : null}
        </p>
      </div>

      <div className="messenger-thread-actions">
        {tel ? (
          <a href={`tel:${tel}`} className="crm-btn crm-btn--ghost messenger-thread-call">
            <Phone size={16} aria-hidden />
            Позвонить
          </a>
        ) : (
          <span className="crm-btn crm-btn--ghost messenger-thread-call is-disabled" aria-disabled>
            <Phone size={16} aria-hidden />
            Нет телефона
          </span>
        )}
        {requestHref ? (
          <Link to={requestHref} className="crm-btn crm-btn--primary messenger-thread-open">
            <ExternalLink size={16} aria-hidden />
            Открыть заявку
          </Link>
        ) : null}
      </div>
    </header>
  );
}