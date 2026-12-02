import { useState, type SyntheticEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Copy, MessageSquare, MoreHorizontal, Phone, UserRound } from 'lucide-react';
import { toast } from '../../../lib/toast';
import { assignRequestToMe, convertContactToRequest, patchContactStatus, patchServiceRequestStatus } from '../../../api/dashboard';
import { copyText } from '../../../lib/clipboard';
import { CONTACT_STATUS_LABELS, SERVICE_REQUEST_STATUS_LABELS } from '../../../lib/labels';
import { formatPhoneDisplay } from '../../../lib/phone';
import type { AttentionItem } from '../../../lib/managerRequestHelpers';
import type { ServiceRequestStatus } from '../../../types/serviceRequest';

type Props = {
  items: AttentionItem[];
  currentManagerId?: string;
  messagesPath: string;
  emptyTitle: string;
  onStatusChanged?: () => void;
};

const URGENCY: Record<string, string> = {
  critical: 'Критично',
  high: 'Высокая',
  medium: 'Средняя',
  low: 'Низкая',
};

function statusLabel(item: AttentionItem) {
  if (item.kind === 'contact') return CONTACT_STATUS_LABELS[item.status || 'NEW'] || 'Новое';
  if (item.status && SERVICE_REQUEST_STATUS_LABELS[item.status as ServiceRequestStatus]) {
    return SERVICE_REQUEST_STATUS_LABELS[item.status as ServiceRequestStatus];
  }
  return 'Заявка';
}

function typeLabel(item: AttentionItem) {
  if (item.kind === 'contact') return 'Обращение с сайта';
  return 'Заявка';
}

function sourceLine(item: AttentionItem) {
  if (item.kind === 'contact') return '';
  if (item.complaint) return item.vehicle || 'Авто не указано';
  return 'Авто не указано';
}

function complaintText(item: AttentionItem) {
  if (item.complaint) return item.complaint;
  if (item.kind === 'contact' && item.vehicle && item.vehicle !== item.customer) return item.vehicle;
  if (!item.complaint && item.vehicle && item.vehicle !== 'Авто не указано' && item.kind !== 'contact') return item.vehicle;
  return '';
}

function placeMenu(event: SyntheticEvent<HTMLDetailsElement>) {
  const details = event.currentTarget;
  const panel = details.querySelector('div');
  if (!panel) return;
  const spaceBelow = window.innerHeight - details.getBoundingClientRect().bottom;
  panel.classList.toggle('is-up', spaceBelow < 200);
}

export function DeskQueueTable({ items, currentManagerId, messagesPath, emptyTitle, onStatusChanged }: Props) {
  const navigate = useNavigate();
  const [busyId, setBusyId] = useState<string | null>(null);

  if (!items.length) {
    return <p className="desk-empty">{emptyTitle}</p>;
  }

  async function copyPhone(item: AttentionItem) {
    if (!item.phone) return;
    const ok = await copyText(item.phone);
    if (ok) toast.success('Телефон скопирован');
    else toast.error('Не удалось скопировать телефон');
  }

  async function takeToWork(item: AttentionItem) {
    if (!item.requestId || item.version == null) return;
    setBusyId(item.id);
    try {
      await patchServiceRequestStatus(item.requestId, 'IN_PROGRESS', item.version);
      toast.success('Обработка начата', { description: item.customer || item.title });
      onStatusChanged?.();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Не удалось начать обработку');
    } finally {
      setBusyId(null);
    }
  }

  async function processContact(item: AttentionItem) {
    if (!item.contactId) return;
    setBusyId(item.id);
    try {
      await patchContactStatus(item.contactId, { status: 'IN_PROGRESS' });
      toast.success('Обращение взято в обработку', { description: item.customer || item.title });
      onStatusChanged?.();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Не удалось обработать обращение');
    } finally {
      setBusyId(null);
    }
  }

  async function createRequestFromContact(item: AttentionItem) {
    if (!item.contactId) return;
    setBusyId(item.id);
    try {
      const created = await convertContactToRequest(item.contactId);
      toast.success(created.alreadyConverted ? 'Заявка уже создана' : 'Заявка создана', {
        description: item.customer || item.title,
      });
      navigate(`/dashboard/manager/requests/${created.requestId}`);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Не удалось создать заявку');
      setBusyId(null);
    }
  }

  function assign(item: AttentionItem) {
    if (!item.requestId) return;
    setBusyId(item.id);
    void assignRequestToMe(item.requestId)
      .then(() => {
        toast.success('Заявка назначена вам');
        onStatusChanged?.();
      })
      .catch((error) => {
        toast.error(error instanceof Error ? error.message : 'Не удалось назначить заявку');
      })
      .finally(() => setBusyId(null));
  }

  return (
    <div className="desk-table-wrap">
      <table className="desk-table">
        <thead>
          <tr>
            <th title="Клиент, автомобиль и телефон">Клиент</th>
            <th>Обращение</th>
            <th>Статус</th>
            <th>Срочность</th>
            <th title="Срок ответа или время без активности">Срок</th>
            <th>Ответственный</th>
            <th>Действия</th>
          </tr>
        </thead>
        <tbody>
          {items.map((item) => (
            <QueueRow
              key={item.id}
              item={item}
              busy={busyId === item.id}
              currentManagerId={currentManagerId}
              messagesPath={messagesPath}
              onOpen={() => navigate(item.to)}
              onCopy={() => void copyPhone(item)}
              onTake={() => void takeToWork(item)}
              onProcess={() => void processContact(item)}
              onCreate={() => void createRequestFromContact(item)}
              onAssign={() => assign(item)}
            />
          ))}
        </tbody>
      </table>
      <div className="desk-cards">
        {items.map((item) => (
          <QueueCard
            key={item.id}
            item={item}
            busy={busyId === item.id}
            currentManagerId={currentManagerId}
            messagesPath={messagesPath}
            onOpen={() => navigate(item.to)}
            onCopy={() => void copyPhone(item)}
            onTake={() => void takeToWork(item)}
            onProcess={() => void processContact(item)}
            onCreate={() => void createRequestFromContact(item)}
            onAssign={() => assign(item)}
          />
        ))}
      </div>
    </div>
  );
}

type RowProps = {
  item: AttentionItem;
  busy: boolean;
  currentManagerId?: string;
  messagesPath: string;
  onOpen: () => void;
  onCopy: () => void;
  onTake: () => void;
  onProcess: () => void;
  onCreate: () => void;
  onAssign: () => void;
};

function QueueRow({ item, busy, currentManagerId, messagesPath, onOpen, onCopy, onTake, onProcess, onCreate, onAssign }: RowProps) {
  const urgencyKey = String(item.urgency || '').toLowerCase();
  const urgency = URGENCY[urgencyKey] || 'Не оценена';
  const complaint = complaintText(item);
  const car = sourceLine(item);
  return (
    <tr
      className={`desk-table-row${busy ? ' is-busy' : ''}`}
      onClick={(event) => {
        const target = event.target as HTMLElement;
        if (target.closest('a, button, summary, details')) return;
        onOpen();
      }}
    >
      <td className="desk-cell-who" data-label="Клиент">
        <Link to={item.to}>{item.customer || item.title}</Link>
        <span className="desk-meta">
          {[
            item.kind === 'contact' ? null : car || 'Авто не указано',
            item.isGuest && !(item.customer || '').startsWith('Гость') ? 'Гость' : null,
            typeLabel(item),
            item.sourceLabel,
          ]
            .filter(Boolean)
            .join(' · ')}
        </span>
        <PhoneLine item={item} onCopy={onCopy} />
      </td>
      <td className="desk-cell-text" data-label="Обращение">
        {complaint ? <p className="desk-complaint" title={complaint}>{complaint}</p> : <span className="desk-muted">Без описания</span>}
      </td>
      <td className="desk-cell-status" data-label="Статус">{statusLabel(item)}</td>
      <td className="desk-cell-urgency" data-label="Срочность">
        <span className={`desk-urgency is-${urgencyKey || 'none'}`}>{urgency}</span>
      </td>
      <td className="desk-cell-time" data-label="Срок ответа">
        <span title={item.timeDetail || item.createdLabel || item.waitLabel}>{item.waitLabel}</span>
      </td>
      <td className="desk-cell-manager" data-label="Ответственный">{item.assignee || 'Не назначен'}</td>
      <td className="desk-cell-actions" data-label="Действия">
        <Actions
          item={item}
          busy={busy}
          currentManagerId={currentManagerId}
          messagesPath={messagesPath}
          onTake={onTake}
          onProcess={onProcess}
          onOpen={onOpen}
          onCreate={onCreate}
          onAssign={onAssign}
          onCopy={onCopy}
        />
      </td>
    </tr>
  );
}

function QueueCard(props: RowProps) {
  const { item, busy, onOpen, onCopy } = props;
  const urgencyKey = String(item.urgency || '').toLowerCase();
  const urgency = URGENCY[urgencyKey] || 'Не оценена';
  const complaint = complaintText(item);
  const car = sourceLine(item);
  return (
    <article
      className={`desk-card${busy ? ' is-busy' : ''}`}
      onClick={(event) => {
        const target = event.target as HTMLElement;
        if (target.closest('a, button, summary, details')) return;
        onOpen();
      }}
    >
      <div className="desk-card-top">
        <div>
          <Link to={item.to}>{item.customer || item.title}</Link>
          {item.kind === 'contact' ? null : <span>{car || 'Авто не указано'}</span>}
          <span className="desk-type">{[typeLabel(item), item.sourceLabel].filter(Boolean).join(' · ')}</span>
        </div>
        <RowMenu {...props} />
      </div>
      <PhoneLine item={item} onCopy={onCopy} />
      {complaint ? <p className="desk-complaint" title={complaint}>{complaint}</p> : null}
      <p className="desk-inline-meta">
        <span>{statusLabel(item)}</span>
        <span className={`desk-urgency is-${urgencyKey || 'none'}`}>{urgency}</span>
        <span title={item.timeDetail || item.waitLabel}>{item.waitLabel}</span>
        <span>{item.assignee || 'Не назначен'}</span>
      </p>
      <div className="desk-card-actions">
        <PrimaryActions {...props} />
      </div>
    </article>
  );
}

function PhoneLine({ item, onCopy }: { item: AttentionItem; onCopy: () => void }) {
  if (!item.phone) {
    return <span className="desk-phone is-missing">Телефон не указан</span>;
  }
  const label = formatPhoneDisplay(item.phone).replace('(', '').replace(') ', ' ');
  return (
    <span className="desk-phone-row">
      <button type="button" className="desk-phone" aria-label="Скопировать телефон" title="Скопировать телефон" onClick={onCopy}>
        <span>{label === '—' ? item.phone : label}</span>
        <Copy size={14} aria-hidden />
      </button>
      <a className="desk-icon" href={`tel:${item.phone}`} aria-label="Позвонить" title="Позвонить">
        <Phone size={16} />
      </a>
    </span>
  );
}

function PrimaryActions({ item, busy, onTake, onProcess, onOpen }: RowProps) {
  const canTake = Boolean(item.requestId && item.version != null && item.status === 'NEW');
  const canProcess = item.kind === 'contact' && item.contactId && (item.status === 'NEW' || !item.status);
  return (
    <>
      {canTake ? (
        <button type="button" className="desk-take" disabled={busy} onClick={onTake}>
          {busy ? 'Берём…' : 'Начать обработку'}
        </button>
      ) : null}
      {canProcess ? (
        <button type="button" className="desk-take" disabled={busy} onClick={onProcess}>
          {busy ? 'Берём…' : 'Обработать обращение'}
        </button>
      ) : null}
      <Link className="desk-open" to={item.to}>
        Открыть
      </Link>
    </>
  );
}

function Actions(props: RowProps) {
  return (
    <div className="desk-row-actions">
      <PrimaryActions {...props} />
      <RowMenu {...props} />
    </div>
  );
}

function RowMenu({ item, busy, currentManagerId, messagesPath, onAssign, onCreate }: RowProps) {
  const canAssign = Boolean(item.requestId && item.assigneeId !== currentManagerId);
  const canConvert = Boolean(item.kind === 'contact' && item.contactId);
  const canChat = Boolean(item.requestId);
  if (!canAssign && !canConvert && !canChat) return null;
  return (
    <details className="desk-menu" onToggle={placeMenu}>
      <summary aria-label="Ещё действия">
        <MoreHorizontal size={16} />
      </summary>
      <div>
        {canAssign ? (
          <button type="button" disabled={busy} onClick={onAssign}>
            <UserRound size={15} aria-hidden />
            Назначить себе
          </button>
        ) : null}
        {canAssign && (canChat || canConvert) ? <hr /> : null}
        {canChat ? (
          <Link to={`${messagesPath}?request=${item.requestId}`}>
            <MessageSquare size={15} aria-hidden />
            Открыть переписку
          </Link>
        ) : null}
        {canConvert ? (
          <button type="button" disabled={busy} onClick={onCreate}>
            Создать заявку из обращения
          </button>
        ) : null}
      </div>
    </details>
  );
}
