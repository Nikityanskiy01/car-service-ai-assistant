import { useQuery } from '@tanstack/react-query';
import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { CalendarDays, CircleHelp, Clock3, Inbox, MessageSquare, RefreshCw, UserRound } from 'lucide-react';
import { ManualIntakeDialog } from '../../components/manager/ManualIntakeDialog';
import {
  getManagerKpi,
  getProfile,
  listConversations,
  listStaffBookings,
  listContacts,
  listRequestActivity,
  listServiceRequests,
} from '../../api/dashboard';
import { ActivityFeed } from '../../components/manager/ActivityFeed';
import { ServiceMetricsChart } from '../../components/manager/ServiceMetricsChart';
import { WorkdeskPersonalKpi } from '../../components/manager/workdesk/WorkdeskPersonalKpi';
import { DeskQueueTable } from '../../components/manager/workdesk/DeskQueueTable';
import { WorkdeskRail } from '../../components/manager/workdesk/WorkdeskRail';
import { BookingDrawer } from '../../components/requests/BookingDrawer';
import { Button } from '../../components/ui/Button';
import { useAuth } from '../../auth/AuthProvider';
import { managerZonePaths } from '../../config/managerPaths';
import { isSameServiceDay } from '../../components/manager/workdesk/schedule/serviceTime';
import { buildAttentionItems, formatElapsed, matchesOwner, type AttentionItem } from '../../lib/managerRequestHelpers';
import { usePageMeta } from '../../hooks/usePageMeta';
import type { ServiceRequest } from '../../types/serviceRequest';
import type { ServiceBooking } from '../../types/dashboard';

const paths = managerZonePaths(false);

type QueueView = 'all' | 'historical' | 'urgent' | 'unanswered' | 'messages' | 'site';

const QUEUE_VIEWS: { id: QueueView; label: string }[] = [
  { id: 'all', label: 'Актуальные' },
  { id: 'historical', label: 'Давно необработанные' },
  { id: 'urgent', label: 'Срочные' },
  { id: 'unanswered', label: 'Ждут ответа' },
  { id: 'messages', label: 'Сообщения' },
  { id: 'site', label: 'С сайта' },
];

const SCOPE_HINT =
  'Фильтры действуют на загруженную выборку стола, до 40 записей каждого типа, а не на весь сервис. «Просрочен ответ» и «Непрочитанные сообщения» считают весь сервис и могут не совпадать с вкладками.';

function isToday(dateIso: string) {
  return isSameServiceDay(dateIso);
}

function shiftDateLabel() {
  const date = new Date().toLocaleDateString('ru-RU', { weekday: 'long', day: 'numeric', month: 'long' });
  return date.charAt(0).toUpperCase() + date.slice(1);
}

export function ManagerWorkDeskPage() {
  usePageMeta({ title: 'Рабочий стол', description: 'Очередь смены и ближайшие записи.' });
  const { hasRole } = useAuth();
  const [selectedBooking, setSelectedBooking] = useState<ServiceBooking | null>(null);
  const [queueView, setQueueView] = useState<QueueView>('all');
  const [ownerFilter, setOwnerFilter] = useState<'all' | 'mine' | 'unassigned'>('all');
  const [shownCount, setShownCount] = useState(10);

  const unreadQuery = useQuery({
    queryKey: ['manager-workdesk-unread'],
    queryFn: () => listConversations({ filter: 'unread' }),
    refetchInterval: 60_000,
    refetchIntervalInBackground: false,
  });

  const deskQuery = useQuery({
    queryKey: ['manager-workdesk'],
    queryFn: async () => {
      let activityData: Awaited<ReturnType<typeof listRequestActivity>> = { items: [] };
      let activityError: string | null = null;
      try {
        activityData = await listRequestActivity(24);
      } catch (activityErr) {
        activityError =
          activityErr instanceof Error ? activityErr.message : 'Не удалось загрузить события';
      }

      const [newReq, slaReq, staleReq, feedbackReq, bookingsData, contactsData, profile, kpiData] =
        await Promise.all([
          listServiceRequests({ status: 'NEW', pageSize: 40, sort: 'attention' }),
          listServiceRequests({ sla: 'breached', pageSize: 40, sort: 'attention' }),
          listServiceRequests({ stale: '1', pageSize: 40, sort: 'attention' }),
          listServiceRequests({ feedback: 'pending', pageSize: 40, sort: 'createdAt' }),
          listStaffBookings(),
          listContacts({ status: 'NEW', pageSize: 40 }),
          getProfile().catch(() => null),
          getManagerKpi(7).catch(() => null),
        ]);
      const byId = new Map<string, ServiceRequest>();
      for (const item of [...newReq.items, ...slaReq.items, ...staleReq.items, ...feedbackReq.items]) {
        byId.set(item.id, item);
      }
      return {
        requests: Array.from(byId.values()),
        bookings: bookingsData,
        contacts: contactsData.items,
        managerName: profile?.fullName?.split(' ')[0] || '',
        managerId: profile?.id || '',
        managerKpi: kpiData,
        activity: activityData.items,
        activityError,
      };
    },
    refetchInterval: 60_000,
    refetchIntervalInBackground: false,
  });

  const loading = deskQuery.isPending && !deskQuery.data;
  const refreshing = deskQuery.isFetching && !deskQuery.isPending;
  const error = deskQuery.error instanceof Error ? deskQuery.error.message : null;
  const requests = deskQuery.data?.requests ?? [];
  const bookings = deskQuery.data?.bookings ?? [];
  const contacts = deskQuery.data?.contacts ?? [];
  const managerKpi = deskQuery.data?.managerKpi ?? null;
  const activity = deskQuery.data?.activity ?? [];
  const activityError = deskQuery.data?.activityError ?? null;
  const managerId = deskQuery.data?.managerId ?? '';
  const lastRefresh = deskQuery.dataUpdatedAt ? new Date(deskQuery.dataUpdatedAt) : null;
  const shift = managerKpi?.shift;

  const load = useCallback(async (silent = false) => {
    void silent;
    await deskQuery.refetch();
  }, [deskQuery]);

  const metrics = useMemo(() => {
    const todayList = bookings.filter((b) => isToday(b.preferredAt) && b.status !== 'CANCELLED');
    return {
      newCount: shift?.newCount ?? 0,
      staleCount: shift?.slaCount ?? 0,
      inProgress: shift?.inProgress ?? 0,
      scheduled: shift?.scheduled ?? 0,
      mine: shift?.mine ?? managerKpi?.personal.activeRequests ?? 0,
      todayBookings: todayList,
      todayWaiting: shift?.todayWaiting ?? todayList.filter((b) => b.status === 'PENDING').length,
      pendingFeedback: shift?.pendingFeedback ?? 0,
      contacts: shift?.contactsNew ?? contacts.length,
    };
  }, [bookings, contacts.length, managerKpi, shift]);

  const attention = useMemo(
    () => buildAttentionItems(requests, bookings, contacts, paths),
    [requests, bookings, contacts],
  );
  const deskItems = useMemo(
    () => attention.items.filter((item) => item.kind !== 'booking'),
    [attention.items],
  );

  const unreadThreads = useMemo<AttentionItem[]>(() => {
    return (unreadQuery.data?.items || [])
      .filter((item) => item.unreadCount > 0)
      .map((row) => ({
        id: row.requestId,
        title: row.customerName,
        customer: row.customerName,
        vehicle: row.vehicle || 'Авто не указано',
        complaint: row.lastMessage?.body || '',
        assignee: row.assignedManager?.fullName,
        assigneeId: row.assignedManager?.id,
        reason: 'Непрочитанное сообщение',
        waitLabel: row.lastMessage ? `Сообщение ${formatElapsed(row.lastMessage.createdAt)}` : 'Непрочитанное',
        timeDetail: row.lastMessage
          ? `Последнее сообщение ${new Date(row.lastMessage.createdAt).toLocaleString('ru-RU')}`
          : undefined,
        to: `${paths.requests}/${row.requestId}`,
        phone: row.phone || undefined,
        urgency: null,
        priority: 70,
        kind: 'request' as const,
        isGuest: row.isGuest,
        requestId: row.requestId,
        status: row.status as ServiceRequest['status'],
        historical: false,
      }));
  }, [unreadQuery.data]);
  const operationalItems = useMemo(
    () => deskItems.filter((item) => item.kind !== 'feedback'),
    [deskItems],
  );
  const itemsForView = useCallback((view: QueueView) => {
    const source = view === 'messages'
      ? unreadThreads
      : view === 'all'
        ? operationalItems.filter((item) => !item.historical)
        : view === 'historical'
          ? operationalItems.filter((item) => item.historical)
          : view === 'urgent'
            ? operationalItems.filter((item) => item.urgency === 'high' || item.urgency === 'critical')
            : view === 'unanswered'
              ? operationalItems.filter((item) => item.kind === 'sla' || item.kind === 'request')
              : operationalItems.filter((item) => item.kind === 'contact');
    return source.filter((item) => matchesOwner(item, ownerFilter, managerId));
  }, [managerId, operationalItems, ownerFilter, unreadThreads]);
  const viewCounts = useMemo(() => {
    return Object.fromEntries(QUEUE_VIEWS.map((view) => [view.id, itemsForView(view.id).length])) as Record<QueueView, number>;
  }, [itemsForView]);
  const shownItems = useMemo(() => itemsForView(queueView), [itemsForView, queueView]);
  const visibleItems = shownItems.slice(0, shownCount);
  const hiddenItems = Math.max(0, shownItems.length - visibleItems.length);
  useEffect(() => {
    setShownCount(10);
  }, [queueView, ownerFilter]);

  const todayBookings = useMemo(
    () =>
      [...metrics.todayBookings].sort(
        (a, b) => new Date(a.preferredAt).getTime() - new Date(b.preferredAt).getTime(),
      ),
    [metrics.todayBookings],
  );

  const crmFailures = shift?.crmFailures ?? activity.filter((item) => item.type === 'CRM_FAILED').length;
  const unreadCount = unreadQuery.data?.unreadTotal || unreadThreads.reduce((sum, item) => sum + 1, 0);

  if (loading) {
    return (
      <div className="workdesk" aria-busy="true">
        <div className="skeleton workdesk-skel-shift" />
        <div className="workdesk-signals">
          <div className="workdesk-signals-row is-action">
            <div className="skeleton workdesk-signal" />
            <div className="skeleton workdesk-signal" />
            <div className="skeleton workdesk-signal" />
            <div className="skeleton workdesk-signal" />
          </div>
        </div>
        <div className="skeleton workdesk-skel-queue" />
      </div>
    );
  }

  return (
    <div className={`desk${refreshing ? ' is-refreshing' : ''}`}>
      <header className="desk-head">
        <div className="desk-head-copy">
          <h1>Рабочий стол</h1>
          <p>
            {shiftDateLabel()}
            {lastRefresh ? (
              <time dateTime={lastRefresh.toISOString()}>
                {' '}
                · обновлено {lastRefresh.toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit' })}
              </time>
            ) : null}
          </p>
        </div>
        <div className="desk-head-actions">
          <Button
            type="button"
            variant="ghost"
            className="desk-refresh"
            onClick={() => void load(true)}
            disabled={refreshing}
            aria-label="Обновить"
          >
            <RefreshCw size={16} className={refreshing ? 'animate-spin' : undefined} />
            <span>Обновить</span>
          </Button>
          <ManualIntakeDialog />
        </div>
      </header>

      {error ? (
        <div className="desk-error" role="alert">
          <p>Не удалось загрузить рабочий стол. {error}</p>
          <Button type="button" variant="secondary" onClick={() => void load()}>
            Повторить
          </Button>
        </div>
      ) : null}

      <nav className="desk-metrics" aria-label="Сводка смены">
        <Metric to={`${paths.requests}?sla=breached`} value={metrics.staleCount} label="Просрочен ответ" icon={<Clock3 size={15} />} tone={metrics.staleCount ? 'hot' : 'quiet'} hint="Весь сервис: нет первого ответа дольше срока SLA" />
        <Metric to={`${paths.requests}?status=NEW`} value={metrics.newCount} label="Новые заявки" icon={<Inbox size={15} />} tone="quiet" hint="Все заявки со статусом «Новая»" />
        <Metric to={`${paths.messages}?filter=unread`} value={unreadCount} label="Непрочитанные сообщения" icon={<MessageSquare size={15} />} tone="quiet" hint="Сообщения клиентов, которые ещё не открыты. Вкладка «Сообщения» считает диалоги в выборке." />
        <Metric to={paths.contacts} value={metrics.contacts} label="Обращения с сайта" icon={<UserRound size={15} />} tone="quiet" hint="Новые обращения с сайта по всему сервису" />
        <Metric to={`${paths.calendar}?filter=today`} value={todayBookings.length} label="Визиты сегодня" icon={<CalendarDays size={15} />} tone="quiet" hint="Записи на сегодня, кроме отменённых" />
      </nav>

      <div className="desk-workspace">
      <section className="desk-main" aria-labelledby="desk-queue-title">
        <div className="desk-main-head">
          <h2 id="desk-queue-title">Очередь обработки</h2>
          <Link to={queueView === 'site' ? paths.contacts : queueView === 'messages' ? `${paths.messages}?filter=unread` : paths.requests}>
            {queueView === 'site' ? 'Все обращения' : queueView === 'messages' ? 'Все диалоги' : 'Все заявки'}
          </Link>
        </div>
        <div className="desk-filter-bar">
          <div className="desk-filters" role="tablist" aria-label="Вид очереди">
            {QUEUE_VIEWS.map((view) => (
              <button
                key={view.id}
                type="button"
                role="tab"
                aria-selected={queueView === view.id}
                aria-pressed={queueView === view.id}
                onClick={() => setQueueView(view.id)}
              >
                {view.label}
                <span aria-hidden="true">{viewCounts[view.id]}</span>
              </button>
            ))}
          </div>
          <label className="desk-filter-picker">
            <span>Показать</span>
            <select
              aria-label="Фильтр очереди"
              value={queueView}
              onChange={(event) => setQueueView(event.target.value as QueueView)}
            >
              {QUEUE_VIEWS.map((view) => (
                <option key={view.id} value={view.id}>
                  {view.label} · {viewCounts[view.id]}
                </option>
              ))}
            </select>
          </label>
          <details className="desk-filter-help">
            <summary aria-label="Область выборки">
              <CircleHelp size={16} />
            </summary>
            <p>{SCOPE_HINT}</p>
          </details>
          <div className="desk-owner" role="group" aria-label="Ответственный">
            {(
              [
                ['all', 'Все'],
                ['mine', 'Мои'],
                ['unassigned', 'Без ответственного'],
              ] as const
            ).map(([id, label]) => (
              <button
                key={id}
                type="button"
                aria-pressed={ownerFilter === id}
                onClick={() => setOwnerFilter(id)}
              >
                {label}
              </button>
            ))}
          </div>
          {queueView === 'messages' ? (
            <Link className="desk-filter-all" to={`${paths.messages}?filter=unread`}>
              Все непрочитанные
            </Link>
          ) : null}
        </div>
        <DeskQueueTable
          items={visibleItems}
          currentManagerId={managerId}
          messagesPath={paths.messages}
          emptyTitle="В этом виде очереди ничего нет."
          onStatusChanged={() => void load(true)}
        />
        <div className="desk-queue-foot">
          <span title="Фильтры действуют на загруженную выборку стола, не на весь сервис">
            Показано {visibleItems.length} из {shownItems.length}
          </span>
          {hiddenItems > 0 ? (
            <button type="button" className="desk-more" onClick={() => setShownCount((count) => count + 10)}>
              Показать ещё · {hiddenItems}
            </button>
          ) : (
            <Link to={queueView === 'site' ? paths.contacts : queueView === 'messages' ? `${paths.messages}?filter=unread` : paths.requests}>
              {queueView === 'site' ? 'Все обращения' : queueView === 'messages' ? 'Все диалоги' : 'Все заявки'}
            </Link>
          )}
        </div>
      </section>

      <WorkdeskRail
        todayBookings={todayBookings}
        crmFailures={crmFailures}
        pendingFeedback={metrics.pendingFeedback}
        aiPath={paths.aiQuality}
        calendarPath={paths.calendar}
        canManage={hasRole(['MANAGER', 'ADMINISTRATOR'])}
        loadError={error}
        onOpenBooking={setSelectedBooking}
        onBookingChanged={(booking) => {
          setSelectedBooking((current) => (current?.id === booking.id ? booking : current));
          void load(true);
        }}
      />
      </div>

      <section className="desk-insights-kpi" aria-labelledby="desk-mine-title">
        <h2 id="desk-mine-title">Моя работа</h2>
        <WorkdeskPersonalKpi
          assigned={metrics.mine}
          inProgressMine={shift?.inProgressMine ?? 0}
          startedToday={shift?.startedToday ?? 0}
          completedToday={shift?.completedToday ?? 0}
          requestsPath={paths.requests}
        />
      </section>

      <div className="desk-insights-grid">
        <section
          id="desk-activity"
          className="desk-insights-panel"
          aria-labelledby="desk-events-title"
        >
          <h2 id="desk-events-title">Последние события</h2>
          <ActivityFeed
            items={activity}
            requestBasePath={paths.requests}
            messagesPath={paths.messages}
            error={activityError}
          />
        </section>
        <section className="desk-insights-panel" aria-labelledby="desk-service-title">
          <h2 id="desk-service-title">Показатели сервиса</h2>
          <p className="desk-insights-panel-sub">За 7 дней · весь сервис</p>
          {managerKpi ? (
            <ServiceMetricsChart kpi={managerKpi} />
          ) : (
            <p className="desk-activity-state">Сводка недоступна.</p>
          )}
        </section>
      </div>

      <BookingDrawer
        booking={selectedBooking}
        onClose={() => setSelectedBooking(null)}
        onUpdated={(b) => {
          setSelectedBooking(b);
          void load(true);
        }}
        requestBasePath={paths.requests}
      />
    </div>
  );
}

function Metric({
  to,
  value,
  label,
  icon,
  tone,
  hint,
}: {
  to: string;
  value: number;
  label: string;
  icon: ReactNode;
  tone: 'quiet' | 'hot';
  hint: string;
}) {
  return (
    <Link to={to} className={`desk-metric is-${tone}${value ? '' : ' is-zero'}`} title={hint}>
      {icon}
      <strong>{value}</strong>
      <span>{label}</span>
    </Link>
  );
}
