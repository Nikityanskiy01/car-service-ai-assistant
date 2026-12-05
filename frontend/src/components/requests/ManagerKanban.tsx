import { useState, type CSSProperties } from 'react';
import { Link } from 'react-router-dom';
import { CalendarClock } from 'lucide-react';
import type { RequestBoardColumn } from '../../api/dashboard';
import { Button } from '../console/ui/button';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '../console/ui/select';
import { formatRequestNumber, formatUrgencyLabel, SERVICE_REQUEST_STATUS_LABELS, urgencyHint } from '../../lib/labels';
import { formatRelativeTime, getRequestUrgency } from '../../lib/managerRequestHelpers';
import { QUEUE_STATUSES } from '../../lib/queueStatuses';
import { slaLabel } from '../../lib/requestSla';
import { allowedNextStatuses } from '../../lib/requestStatus';
import { QUEUE_STATUS_HINTS } from '../../lib/managerGuide';
import type { ServiceRequest, ServiceRequestStatus } from '../../types/serviceRequest';

const WIP_LIMIT_NEW = 10;

const COLUMN_TITLES: Record<ServiceRequestStatus, string> = {
  NEW: 'Новые',
  IN_PROGRESS: 'В работе',
  SCHEDULED: 'Запланировано',
  COMPLETED: 'Завершено',
  CANCELLED: 'Отменено',
};

export function ManagerKanban({
  columns,
  selectedIds = [],
  onStatusChange,
  onLoadMore,
  onToggleSelected,
  loadingMore,
  requestBasePath = '/dashboard/manager/requests',
}: {
  columns: Partial<Record<ServiceRequestStatus, RequestBoardColumn>>;
  selectedIds?: string[];
  onStatusChange: (request: ServiceRequest, next: ServiceRequestStatus) => void;
  onLoadMore: (status: ServiceRequestStatus) => void;
  onToggleSelected?: (id: string) => void;
  loadingMore?: Partial<Record<ServiceRequestStatus, boolean>>;
  requestBasePath?: string;
}) {
  const [draggingId, setDraggingId] = useState<string | null>(null);
  const [dropTarget, setDropTarget] = useState<ServiceRequestStatus | null>(null);
  const [collapsed, setCollapsed] = useState<Record<string, boolean>>({ CANCELLED: true });

  const visible = QUEUE_STATUSES.filter((status) => columns[status]);
  const newTotal = columns.NEW?.total ?? 0;

  function handleDrop(columnStatus: ServiceRequestStatus) {
    const item = visible
      .flatMap((status) => columns[status]?.items ?? [])
      .find((request) => request.id === draggingId);
    setDraggingId(null);
    setDropTarget(null);
    if (item && item.status !== columnStatus) {
      onStatusChange(item, columnStatus);
    }
  }

  return (
    <div className="kanban-board-shell">
      <section
        className="kanban-board"
        aria-label="Доска заявок по статусам"
        style={{ '--kanban-cols': String(visible.length) } as CSSProperties}
      >
        {visible.map((status) => {
          const column = columns[status]!;
          const isCollapsed = status === 'CANCELLED' && Boolean(collapsed.CANCELLED);
          const overWip = status === 'NEW' && newTotal > WIP_LIMIT_NEW;
          const remaining = Math.max(0, column.total - column.items.length);

          return (
            <article
              key={status}
              className={[
                'kanban-column',
                `kanban-column--${status.toLowerCase()}`,
                dropTarget === status ? 'is-drop-target' : '',
                overWip ? 'is-wip-limit' : '',
                isCollapsed ? 'is-collapsed' : '',
              ]
                .filter(Boolean)
                .join(' ')}
              onDragOver={(event) => {
                event.preventDefault();
                setDropTarget(status);
              }}
              onDragLeave={() => setDropTarget((prev) => (prev === status ? null : prev))}
              onDrop={(event) => {
                event.preventDefault();
                handleDrop(status);
              }}
            >
              <header className="kanban-column-head">
                <span className="kanban-column-dot" aria-hidden />
                <h3 title={QUEUE_STATUS_HINTS[status]}>{COLUMN_TITLES[status]}</h3>
                <span className="kanban-column-count tnum" title={`Заявок в колонке: ${column.total}`}>
                  {column.total}
                </span>
                {status === 'NEW' && overWip ? (
                  <span className="kanban-wip-hint tnum" title={`Рекомендуемый лимит: ${WIP_LIMIT_NEW}`}>
                    +{newTotal - WIP_LIMIT_NEW}
                  </span>
                ) : null}
                {status === 'CANCELLED' ? (
                  <button
                    type="button"
                    className="kanban-collapse-btn"
                    onClick={() => setCollapsed((prev) => ({ ...prev, CANCELLED: !prev.CANCELLED }))}
                  >
                    {isCollapsed ? 'Показать' : 'Скрыть'}
                  </button>
                ) : null}
              </header>
              <div className="kanban-items">
                {column.items.map((item) => {
                  const urgency = getRequestUrgency(item.consultationSession);
                  const sla = slaLabel(item);
                  const car = `${item.snapshotMake || ''} ${item.snapshotModel || ''}`.trim();
                  const clientName = item.client?.fullName || item.guestName || 'Гость';

                  return (
                    <div
                      key={item.id}
                      className={`kanban-card-wrap${draggingId === item.id ? ' is-dragging' : ''}${selectedIds.includes(item.id) ? ' is-selected' : ''}`}
                      draggable
                      onDragStart={() => setDraggingId(item.id)}
                      onDragEnd={() => {
                        setDraggingId(null);
                        setDropTarget(null);
                      }}
                    >
                      <Link to={`${requestBasePath}/${item.id}`} className="kanban-card-link">
                        <span className="kanban-card-row kanban-card-row--top">
                          {onToggleSelected ? (
                            <input
                              type="checkbox"
                              className="kanban-card-check size-4 accent-[var(--brand-primary)]"
                              aria-label={`Выбрать заявку №${formatRequestNumber(item.id)}`}
                              checked={selectedIds.includes(item.id)}
                              onChange={() => onToggleSelected(item.id)}
                              onClick={(event) => event.stopPropagation()}
                            />
                          ) : null}
                          <span className="kanban-card-id tnum">№{formatRequestNumber(item.id)}</span>
                          <span className="kanban-card-time tnum">{formatRelativeTime(item.createdAt)}</span>
                        </span>
                        <span className="kanban-card-name">{clientName}</span>
                        <span className="kanban-card-car">{car || 'Авто не указано'}</span>
                        <span className="kanban-card-problem">
                          {item.snapshotSymptoms?.trim() || 'Без описания'}
                        </span>
                        <span className="kanban-card-foot">
                          {sla ? (
                            <span className="kanban-sla-overdue tnum" title="Просрочен срок ответа">
                              {sla}
                            </span>
                          ) : null}
                          {urgency && urgency !== 'low' ? (
                            <span
                              className={`kanban-urgency kanban-urgency--${urgency}`}
                              title={urgencyHint(urgency) || undefined}
                            >
                              {formatUrgencyLabel(urgency)}
                            </span>
                          ) : null}
                          {item.status === 'SCHEDULED' ? (
                            <span className="kanban-booking" title="Запланирован визит в сервис">
                              <CalendarClock size={12} aria-hidden />
                              Запись
                            </span>
                          ) : null}
                          <span className="kanban-card-assignee">
                            {item.assignedManager?.fullName || 'Не назначен'}
                          </span>
                        </span>
                      </Link>
                      <div
                        className="kanban-card-status"
                        onPointerDown={(event) => event.stopPropagation()}
                      >
                        <Select
                          value={item.status}
                          onValueChange={(value) => onStatusChange(item, value as ServiceRequestStatus)}
                        >
                          <SelectTrigger
                            className="kanban-status-trigger"
                            aria-label="Изменить статус заявки"
                            onClick={(event) => event.stopPropagation()}
                          >
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            {[
                              item.status,
                              ...allowedNextStatuses(item.status).filter((next) => next !== item.status),
                            ].map((nextStatus) => (
                              <SelectItem key={nextStatus} value={nextStatus}>
                                {SERVICE_REQUEST_STATUS_LABELS[nextStatus]}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </div>
                    </div>
                  );
                })}
                {!column.items.length ? <p className="kanban-column-empty">В этой колонке пока нет заявок</p> : null}
                {remaining > 0 ? (
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    className="kanban-load-more"
                    disabled={loadingMore?.[status]}
                    onClick={() => onLoadMore(status)}
                  >
                    {loadingMore?.[status] ? 'Загрузка…' : `Ещё ${remaining}`}
                  </Button>
                ) : null}
              </div>
            </article>
          );
        })}
      </section>
    </div>
  );
}