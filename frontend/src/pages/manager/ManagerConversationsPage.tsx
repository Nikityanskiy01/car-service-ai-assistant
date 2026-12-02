import { useQuery } from '@tanstack/react-query';
import { useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { listConversations, listRequestMessages, sendRequestMessage, type ConversationListItem } from '../../api/dashboard';
import { FollowUpChatPanel } from '../../components/messages/FollowUpChatPanel';
import { managerZonePaths } from '../../config/managerPaths';
import { usePageMeta } from '../../hooks/usePageMeta';
import { MESSAGE_TEMPLATES } from '../../lib/messageTemplates';
import { SERVICE_REQUEST_STATUS_LABELS } from '../../lib/labels';

type Filter = 'all' | 'unread' | 'mine';

export function ManagerConversationsPage({ adminZone = false }: { adminZone?: boolean }) {
  const paths = managerZonePaths(adminZone);
  const [params, setParams] = useSearchParams();
  const filter = (params.get('filter') as Filter) || 'all';
  const selectedId = params.get('request') || '';
  const [q, setQ] = useState(params.get('q') || '');
  const [reply, setReply] = useState('');
  const [sending, setSending] = useState(false);
  usePageMeta({ title: 'Переписка', description: 'Сообщения клиентов по заявкам.' });

  const listQuery = useQuery({
    queryKey: ['manager-conversations', filter, q],
    queryFn: () => listConversations({ filter, q }),
    refetchInterval: 45_000,
  });

  const items = listQuery.data?.items ?? [];
  const activeId = selectedId || items[0]?.requestId || '';
  const active = items.find((item) => item.requestId === activeId) || null;

  const threadQuery = useQuery({
    queryKey: ['manager-conversation-thread', activeId],
    queryFn: () => listRequestMessages(activeId, { markRead: true }),
    enabled: Boolean(activeId),
  });

  const closed = active ? active.status === 'COMPLETED' || active.status === 'CANCELLED' : false;

  const filters = useMemo(
    () =>
      [
        ['all', 'Все'],
        ['unread', 'Непрочитанные'],
        ['mine', 'Мои'],
      ] as const,
    [],
  );

  function select(item: ConversationListItem) {
    const next = new URLSearchParams(params);
    next.set('request', item.requestId);
    setParams(next);
  }

  return (
    <section className="manager-conversations">
      <header className="manager-conversations-head">
        <div>
          <h1>Переписка</h1>
          <p>Только сообщения человека. Диалог с ИИ остаётся во вкладке заявки «ИИ-разбор».</p>
        </div>
        <input
          className="input"
          value={q}
          placeholder="Клиент, телефон, авто"
          onChange={(event) => setQ(event.target.value)}
        />
      </header>
      <div className="manager-conversations-filters">
        {filters.map(([id, label]) => (
          <button
            key={id}
            type="button"
            className={filter === id ? 'is-active' : ''}
            onClick={() => {
              const next = new URLSearchParams(params);
              next.set('filter', id);
              setParams(next);
            }}
          >
            {label}
          </button>
        ))}
      </div>
      <div className="manager-conversations-layout">
        <ul className="manager-conversations-list">
          {listQuery.isPending ? <li className="muted">Загрузка…</li> : null}
          {listQuery.isError ? <li>Не удалось загрузить переписку.</li> : null}
          {!listQuery.isPending && !items.length ? <li className="muted">Сообщений пока нет.</li> : null}
          {items.map((item) => (
            <li key={item.requestId}>
              <button type="button" className={item.requestId === activeId ? 'is-active' : ''} onClick={() => select(item)}>
                <strong>
                  {item.customerName}
                  {item.unreadCount ? <span className="manager-unread">{item.unreadCount}</span> : null}
                </strong>
                <span>{item.vehicle || 'Авто не указано'}</span>
                <span className="muted">{item.lastMessage?.body || 'Без текста'}</span>
              </button>
            </li>
          ))}
        </ul>
        <div className="manager-conversations-thread">
          {active ? (
            <>
              <header className="manager-conversations-context">
                <div>
                  <strong>{active.customerName}</strong>
                  <span>
                    {active.vehicle || 'Авто не указано'} · {(SERVICE_REQUEST_STATUS_LABELS as Record<string, string>)[active.status] || active.status}
                    {active.isGuest ? ' · гость без кабинета' : ''}
                  </span>
                </div>
                <Link to={`${paths.requests}/${active.requestId}?tab=messages`}>Открыть заявку</Link>
              </header>
              <FollowUpChatPanel
                title="Клиент"
                subtitle={active.phone || 'Телефон не указан'}
                messages={threadQuery.data || []}
                value={reply}
                onChange={setReply}
                onSubmit={async () => {
                  if (!reply.trim()) return;
                  setSending(true);
                  try {
                    await sendRequestMessage(active.requestId, { body: reply.trim() });
                    setReply('');
                    await threadQuery.refetch();
                    await listQuery.refetch();
                  } finally {
                    setSending(false);
                  }
                }}
                disabled={closed}
                sending={sending}
                placeholder={closed ? 'Переписка закрыта' : 'Ответ клиенту'}
                templates={MESSAGE_TEMPLATES.map((template) => ({ id: template.id, label: template.label, body: template.body }))}
                closedMessage={closed ? 'Заявка завершена или отменена. Новая гарантия — отдельная заявка.' : undefined}
                viewerRole="MANAGER"
                emptyTitle="Сообщений нет"
                emptyDescription="Откройте заявку, чтобы написать первым."
              />
            </>
          ) : (
            <p className="muted">Выберите переписку слева.</p>
          )}
        </div>
      </div>
    </section>
  );
}
