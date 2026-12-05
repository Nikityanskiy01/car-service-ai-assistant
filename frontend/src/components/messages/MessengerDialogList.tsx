import type { ConversationListItem } from '../../api/dashboard';
import { UserAvatar } from '../ui/UserAvatar';
import { conversationPreview, formatConversationListTime } from './messengerUtils';

type Props = {
  items: ConversationListItem[];
  activeId: string;
  onSelect: (item: ConversationListItem) => void;
  loading?: boolean;
  error?: boolean;
  emptyQuery?: boolean;
};

export function MessengerDialogList({ items, activeId, onSelect, loading, error, emptyQuery }: Props) {
  if (loading) {
    return <p className="messenger-sidebar-status muted-text">Загрузка диалогов…</p>;
  }

  if (error) {
    return <p className="messenger-sidebar-status form-error">Не удалось загрузить переписку.</p>;
  }

  if (!items.length) {
    return (
      <p className="messenger-sidebar-status muted-text">
        {emptyQuery ? 'Ничего не найдено. Измените запрос или фильтр.' : 'Сообщений пока нет.'}
      </p>
    );
  }

  return (
    <ul className="messenger-dialog-list" role="listbox" aria-label="Диалоги с клиентами">
      {items.map((item) => {
        const active = item.requestId === activeId;
        const unread = item.unreadCount > 0;
        const previewSource = item.lastMessage?.body;
        const preview = conversationPreview(previewSource);
        const timeSource = item.lastMessage?.createdAt || item.updatedAt;

        return (
          <li key={item.requestId} role="none">
            <button
              type="button"
              role="option"
              aria-selected={active}
              className={`messenger-dialog-item${active ? ' is-active' : ''}${unread ? ' is-unread' : ''}`}
              onClick={() => onSelect(item)}
            >
              <UserAvatar name={item.customerName} size={40} className="messenger-dialog-avatar" />
              <span className="messenger-dialog-body">
                <span className="messenger-dialog-top">
                  <strong className="messenger-dialog-name">{item.customerName}</strong>
                  {timeSource ? (
                    <time className="messenger-dialog-time tnum" dateTime={timeSource}>
                      {formatConversationListTime(timeSource)}
                    </time>
                  ) : null}
                </span>
                <span className="messenger-dialog-vehicle">{item.vehicle || 'Авто не указано'}</span>
                <span className="messenger-dialog-preview">{preview}</span>
              </span>
              {unread ? (
                <span className="messenger-dialog-unread" aria-label={`Непрочитано: ${item.unreadCount}`}>
                  {item.unreadCount > 99 ? '99+' : item.unreadCount}
                </span>
              ) : null}
            </button>
          </li>
        );
      })}
    </ul>
  );
}