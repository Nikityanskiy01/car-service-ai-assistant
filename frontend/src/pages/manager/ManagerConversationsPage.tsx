import { useQuery } from '@tanstack/react-query';
import { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  listConversations,
  listRequestMessages,
  sendRequestMessage,
  type ConversationListItem,
} from '../../api/dashboard';
import { FollowUpChatPanel } from '../../components/messages/FollowUpChatPanel';
import { MessengerDialogList } from '../../components/messages/MessengerDialogList';
import {
  mergeDialogListItems,
  resolveActiveConversation,
  resolveActiveConversationId,
  syncPinnedConversation,
} from '../../components/messages/messengerConversationState';
import { MessengerThreadHeader } from '../../components/messages/MessengerThreadHeader';
import { EmptyState } from '../../components/ui/EmptyState';
import { managerZonePaths } from '../../config/managerPaths';
import { useDebouncedValue } from '../../hooks/useDebouncedValue';
import { useMediaQuery } from '../../hooks/useMediaQuery';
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
  const debouncedQ = useDebouncedValue(q, 300);
  const [reply, setReply] = useState('');
  const [sending, setSending] = useState(false);
  const [sendError, setSendError] = useState<string | null>(null);
  const [pinnedConversation, setPinnedConversation] = useState<ConversationListItem | null>(null);
  const isMobile = useMediaQuery('(max-width: 768px)');

  usePageMeta({ title: 'Переписка', description: 'Сообщения клиентов по заявкам.' });

  useEffect(() => {
    const next = new URLSearchParams(params);
    const trimmed = debouncedQ.trim();
    if (trimmed) next.set('q', trimmed);
    else next.delete('q');
    if (next.toString() !== params.toString()) setParams(next, { replace: true });
    // eslint-disable-next-line react-hooks/exhaustive-deps -- sync debounced search to URL
  }, [debouncedQ]);

  const listQuery = useQuery({
    queryKey: ['manager-conversations', filter, debouncedQ],
    queryFn: () => listConversations({ filter, q: debouncedQ.trim() || undefined }),
    refetchInterval: 45_000,
  });

  const items = listQuery.data?.items ?? [];

  const activeId = resolveActiveConversationId(
    selectedId,
    isMobile,
    items[0]?.requestId,
  );

  useEffect(() => {
    setPinnedConversation((prev) => syncPinnedConversation(selectedId, items, prev));
  }, [selectedId, items]);

  const activeFromList = useMemo(
    () => resolveActiveConversation(items, activeId, pinnedConversation),
    [items, activeId, pinnedConversation],
  );

  const metaHydrateQuery = useQuery({
    queryKey: ['manager-conversation-meta', selectedId],
    queryFn: async () => {
      const { items: allItems } = await listConversations({ filter: 'all', pageSize: 50 });
      return allItems.find((item) => item.requestId === selectedId) ?? null;
    },
    enabled: Boolean(selectedId) && !activeFromList,
    staleTime: 60_000,
  });

  useEffect(() => {
    if (metaHydrateQuery.data) setPinnedConversation(metaHydrateQuery.data);
  }, [metaHydrateQuery.data]);

  const active = activeFromList ?? metaHydrateQuery.data ?? null;

  const sidebarItems = useMemo(
    () => mergeDialogListItems(items, activeId, pinnedConversation),
    [items, activeId, pinnedConversation],
  );

  const threadQuery = useQuery({
    queryKey: ['manager-conversation-thread', activeId],
    queryFn: () => listRequestMessages(activeId, { markRead: true }),
    enabled: Boolean(activeId),
    refetchInterval: 30_000,
  });

  const threadInaccessible =
    Boolean(selectedId) &&
    threadQuery.isError &&
    !threadQuery.isFetching &&
    !threadQuery.isPending &&
    !metaHydrateQuery.isFetching;

  useEffect(() => {
    if (!threadInaccessible || !selectedId) return;
    const next = new URLSearchParams(params);
    next.delete('request');
    setParams(next, { replace: true });
    setPinnedConversation(null);
    setReply('');
    // eslint-disable-next-line react-hooks/exhaustive-deps -- drop stale selection on hard failure
  }, [threadInaccessible, selectedId]);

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

  const shellClass =
    `messenger-shell${isMobile && activeId ? ' is-thread-open' : ''}`.trim();

  const showThread = Boolean(activeId && active && !threadInaccessible);

  function select(item: ConversationListItem) {
    setPinnedConversation(item);
    const next = new URLSearchParams(params);
    next.set('request', item.requestId);
    setParams(next);
    setSendError(null);
  }

  function setFilter(id: Filter) {
    const next = new URLSearchParams(params);
    next.set('filter', id);
    setParams(next);
  }

  function backToList() {
    const next = new URLSearchParams(params);
    next.delete('request');
    setParams(next);
    setPinnedConversation(null);
  }

  async function submitReply() {
    if (!activeId || !active || !reply.trim() || sending) return;
    setSending(true);
    setSendError(null);
    const body = reply.trim();
    try {
      await sendRequestMessage(activeId, { body });
      setReply('');
      await threadQuery.refetch();
      await listQuery.refetch();
    } catch (e) {
      setSendError(e instanceof Error ? e.message : 'Не удалось отправить сообщение');
    } finally {
      setSending(false);
    }
  }

  const statusLabel = active
    ? (SERVICE_REQUEST_STATUS_LABELS as Record<string, string>)[active.status] || active.status
    : '';

  return (
    <section className="manager-conversations messenger-page">
      <header className="messenger-page-intro">
        <h1>Переписка</h1>
        <p>Только сообщения человека. Диалог с ИИ — во вкладке заявки «ИИ-разбор».</p>
      </header>

      <div className={shellClass}>
        <aside className="messenger-sidebar" aria-label="Список диалогов">
          <div className="messenger-sidebar-tools">
            <input
              className="input messenger-sidebar-search"
              value={q}
              placeholder="Клиент, телефон, авто"
              onChange={(event) => setQ(event.target.value)}
              aria-label="Поиск диалогов"
            />
            <div className="messenger-sidebar-filters" role="tablist" aria-label="Фильтр диалогов">
              {filters.map(([id, label]) => (
                <button
                  key={id}
                  type="button"
                  role="tab"
                  aria-selected={filter === id}
                  className={filter === id ? 'is-active' : ''}
                  onClick={() => setFilter(id)}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>
          <MessengerDialogList
            items={sidebarItems}
            activeId={activeId}
            onSelect={select}
            loading={listQuery.isPending}
            error={listQuery.isError}
            emptyQuery={Boolean(debouncedQ.trim())}
          />
        </aside>

        <main className="messenger-main">
          {showThread ? (
            <>
              <MessengerThreadHeader
                customerName={active!.customerName}
                vehicle={active!.vehicle}
                statusLabel={statusLabel}
                phone={active!.phone}
                guestNote={active!.isGuest}
                requestHref={`${paths.requests}/${active!.requestId}?tab=messages`}
                onBack={isMobile ? backToList : undefined}
              />
              <FollowUpChatPanel
                variant="messenger"
                scrollKey={active!.requestId}
                messages={threadQuery.data ?? []}
                value={reply}
                onChange={setReply}
                onSubmit={submitReply}
                disabled={closed || threadQuery.isError}
                sending={sending}
                error={
                  sendError ||
                  (threadQuery.isError ? 'Не удалось загрузить сообщения. Обновите страницу.' : null)
                }
                placeholder={closed ? 'Переписка закрыта' : 'Ответ клиенту…'}
                templates={MESSAGE_TEMPLATES.map((template) => ({
                  id: template.id,
                  label: template.label,
                  body: template.body,
                }))}
                closedMessage={
                  closed ? 'Заявка завершена или отменена. Новая гарантия — отдельная заявка.' : undefined
                }
                viewerRole="MANAGER"
                emptyTitle={threadQuery.isPending ? 'Загрузка…' : 'Сообщений нет'}
                emptyDescription="Напишите клиенту первое сообщение."
              />
            </>
          ) : (
            <div className="messenger-main-empty">
              {listQuery.isPending ||
              (selectedId && !active && (metaHydrateQuery.isPending || threadQuery.isPending)) ? (
                <p className="muted-text">Загрузка…</p>
              ) : (
                <EmptyState
                  title={isMobile ? 'Выберите диалог' : 'Диалог не выбран'}
                  description={
                    isMobile
                      ? 'Нажмите на клиента в списке, чтобы открыть переписку.'
                      : 'Выберите клиента в списке слева или дождитесь нового сообщения.'
                  }
                />
              )}
            </div>
          )}
        </main>
      </div>
    </section>
  );
}