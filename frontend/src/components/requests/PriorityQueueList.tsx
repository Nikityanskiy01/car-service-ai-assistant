import { useState, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { Phone } from 'lucide-react';
import { toast } from '../../lib/toast';
import { patchServiceRequestStatus } from '../../api/dashboard';
import type { AttentionItem } from '../../lib/managerRequestHelpers';
import { formatUrgencyLabel } from '../../lib/labels';
import { CopyPhoneButton } from '../ui/CopyPhoneButton';
import { EmptyState } from '../ui/EmptyState';

type Props = {
  items: AttentionItem[];
  emptyTitle?: string;
  emptyDescription?: string;
  emptyAction?: ReactNode;
  onOpenBooking?: (bookingId: string) => void;
  onStatusChanged?: () => void;
};

export function PriorityQueueList({
  items,
  emptyTitle = 'Сейчас ничего не требует внимания',
  emptyDescription = 'Новые заявки, сообщения и обращения с сайта появятся здесь.',
  emptyAction,
  onOpenBooking,
  onStatusChanged,
}: Props) {
  const [busyId, setBusyId] = useState<string | null>(null);

  if (!items.length) {
    return <EmptyState title={emptyTitle} description={emptyDescription} action={emptyAction} />;
  }

  async function takeToWork(item: AttentionItem) {
    if (!item.requestId || item.version == null) return;
    setBusyId(item.id);
    try {
      await patchServiceRequestStatus(item.requestId, 'IN_PROGRESS', item.version);
      toast.success('Заявка в работе', { description: item.vehicle || item.customer || item.title });
      onStatusChanged?.();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Не удалось взять заявку в работу');
    } finally {
      setBusyId(null);
    }
  }

  return (
    <ul className="desk-queue-list">
      {items.map((item) => {
        const canTake = Boolean(item.requestId && item.version != null && item.status === 'NEW');
        const busy = busyId === item.id;
        const urgency = formatUrgencyLabel(String(item.urgency || '').toLowerCase());
        const headline = item.vehicle || item.title;
        const alreadyGuest = Boolean(item.customer && item.customer.startsWith('Гость'));
        const role = item.kind === 'contact' ? '' : item.isGuest ? (alreadyGuest ? '' : 'Гость') : 'Клиент';
        const who = [item.customer, role].filter(Boolean).join(' · ');
        return (
          <li key={item.id} className={`desk-row kind-${item.kind}${busy ? ' is-busy' : ''}`}>
            <div className="desk-row-main">
              <strong title={headline}>{headline}</strong>
              {who && who !== headline ? <p className="desk-row-who">{who}</p> : null}
              {item.complaint ? (
                <p className="desk-row-complaint" title={item.complaint}>
                  {item.complaint}
                </p>
              ) : null}
            </div>
            <div className="desk-row-side">
              <div className="desk-row-meta">
                {item.waitLabel ? <span className="desk-row-wait">{item.waitLabel}</span> : null}
                {urgency ? <span className={`desk-urgency is-${String(item.urgency).toLowerCase()}`}>{urgency}</span> : null}
                {!urgency && item.marker && item.marker !== headline && item.marker !== 'Ожидает ответа' && item.marker !== 'Нет активности' ? (
                  <span className="desk-marker">{item.marker}</span>
                ) : null}
                {item.createdLabel ? <span className="desk-assignee">{item.createdLabel}</span> : null}
                {item.assignee ? <span className="desk-assignee">Ведёт {item.assignee}</span> : null}
              </div>
            <div className="desk-row-actions">
              {item.phone ? (
                <a className="desk-icon" href={`tel:${item.phone}`} aria-label="Позвонить" title="Позвонить">
                  <Phone size={16} />
                </a>
              ) : null}
              {item.phone ? <CopyPhoneButton phone={item.phone} label="" /> : null}
              {canTake ? (
                <button type="button" className="desk-take" disabled={busy} onClick={() => void takeToWork(item)}>
                  {busy ? 'Берём…' : 'В работу'}
                </button>
              ) : null}
              {item.bookingId && onOpenBooking ? (
                <button type="button" className="desk-open" onClick={() => onOpenBooking(item.bookingId!)}>
                  Открыть
                </button>
              ) : (
                <Link className="desk-open" to={item.to}>
                  Открыть
                </Link>
              )}
            </div>
            </div>
          </li>
        );
      })}
    </ul>
  );
}
