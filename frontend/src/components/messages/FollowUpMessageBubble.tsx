import { Check, CheckCheck } from 'lucide-react';
import type { FollowUpMessage } from '../../api/dashboard';
import { MessageAttachmentList } from '../requests/MessageAttachmentList';

function formatMessageTime(value: string) {
  return new Date(value).toLocaleString('ru-RU', {
    hour: '2-digit',
    minute: '2-digit',
  });
}

function initials(name: string) {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? '')
    .join('');
}

function DeliveryTicks({ status }: { status: 'sent' | 'read' }) {
  const read = status === 'read';
  const Icon = read ? CheckCheck : Check;
  return (
    <span
      className={`follow-up-bubble-ticks ${read ? 'is-read' : 'is-sent'}`}
      aria-label={read ? 'Прочитано' : 'Отправлено'}
      title={read ? 'Прочитано' : 'Отправлено'}
    >
      <Icon size={14} strokeWidth={2.4} aria-hidden />
    </span>
  );
}

type Props = {
  message: FollowUpMessage;
  viewerRole?: 'CLIENT' | 'MANAGER' | 'ADMINISTRATOR';
  groupedWithPrevious?: boolean;
  isGroupTail?: boolean;
};

export function FollowUpMessageBubble({
  message,
  viewerRole = 'CLIENT',
  groupedWithPrevious = false,
  isGroupTail = true,
}: Props) {
  const isOwn =
    viewerRole === 'CLIENT'
      ? message.author?.role === 'CLIENT'
      : message.author?.role !== 'CLIENT';
  const name = isOwn
    ? 'Вы'
    : message.author?.fullName || (viewerRole === 'CLIENT' ? 'Менеджер' : 'Клиент');
  const deliveryStatus = isOwn ? message.deliveryStatus ?? null : null;

  const classNames = [
    'follow-up-bubble',
    isOwn ? 'is-own' : 'is-peer',
    groupedWithPrevious ? 'is-grouped' : '',
    groupedWithPrevious && isGroupTail ? 'is-group-tail' : '',
  ]
    .filter(Boolean)
    .join(' ');

  return (
    <article className={classNames} aria-label={`Сообщение: ${name}`}>
      {!isOwn ? (
        <div
          className={`follow-up-bubble-avatar${groupedWithPrevious ? ' is-spacer' : ''}`}
          aria-hidden
        >
          {groupedWithPrevious ? '' : initials(name) || 'М'}
        </div>
      ) : null}
      <div className="follow-up-bubble-stack">
        {!isOwn && !groupedWithPrevious ? <p className="follow-up-bubble-name">{name}</p> : null}
        <div className="follow-up-bubble-card">
          {message.body ? <p className="follow-up-bubble-text">{message.body}</p> : null}
          <MessageAttachmentList attachments={message.attachments} />
          <span className="follow-up-bubble-meta">
            <time dateTime={message.createdAt}>{formatMessageTime(message.createdAt)}</time>
            {deliveryStatus ? <DeliveryTicks status={deliveryStatus} /> : null}
          </span>
        </div>
      </div>
    </article>
  );
}