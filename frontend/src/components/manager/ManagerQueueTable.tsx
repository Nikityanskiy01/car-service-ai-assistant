import { Link, useNavigate } from 'react-router-dom';
import { ArrowDown, ArrowUp, ChevronRight, Copy, Phone } from 'lucide-react';
import { Badge } from '../console/ui/badge';
import { Button } from '../console/ui/button';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '../console/ui/table';
import type { RequestListParams } from '../../api/dashboard';
import { formatRequestNumber, SERVICE_REQUEST_STATUS_LABELS, URGENCY_LABELS, urgencyHint } from '../../lib/labels';
import {
  formatRelativeTime,
  getRequestConfidence,
  getRequestUrgency,
  requestSourceLabel,
} from '../../lib/managerRequestHelpers';
import { slaLabel } from '../../lib/requestSla';
import { QUEUE_STATUS_HINTS } from '../../lib/managerGuide';
import { HintLabel, HintTooltip } from './help/HintLabel';
import type { ServiceRequest, ServiceRequestStatus } from '../../types/serviceRequest';

type SortKey = NonNullable<RequestListParams['sort']>;

type Props = {
  requests: ServiceRequest[];
  selectedIds: string[];
  sort: SortKey;
  dir: 'asc' | 'desc';
  refreshing?: boolean;
  requestBasePath: string;
  onToggleSelected: (id: string) => void;
  onToggleSelectAll: () => void;
  onToggleSort: (key: SortKey) => void;
  onCopyPhone: (phone: string) => void;
};

function statusVariant(status: ServiceRequestStatus): 'default' | 'secondary' | 'destructive' | 'success' | 'warning' {
  if (status === 'COMPLETED') return 'success';
  if (status === 'CANCELLED') return 'destructive';
  if (status === 'NEW') return 'warning';
  if (status === 'IN_PROGRESS') return 'default';
  return 'secondary';
}

function urgencyVariant(urgency: string | null): 'secondary' | 'warning' | 'destructive' {
  if (urgency === 'critical' || urgency === 'high') return 'destructive';
  if (urgency === 'medium') return 'warning';
  return 'secondary';
}

function rowTone(item: ServiceRequest, sla: string | null, urgency: string | null) {
  if (sla) return undefined;
  if (urgency === 'critical' || urgency === 'high') return 'warn';
  if (item.status === 'NEW' && !item.assignedManager) return 'fresh';
  return undefined;
}

function isRowChrome(target: EventTarget | null) {
  if (!(target instanceof HTMLElement)) return false;
  return Boolean(target.closest('a, button, input, label, select'));
}

export function ManagerQueueTable({
  requests,
  selectedIds,
  sort,
  dir,
  refreshing,
  requestBasePath,
  onToggleSelected,
  onToggleSelectAll,
  onToggleSort,
  onCopyPhone,
}: Props) {
  const navigate = useNavigate();
  const allSelected = requests.length > 0 && selectedIds.length === requests.length;

  return (
    <>
      <div className={`queue-table${refreshing ? ' is-refreshing' : ''}`}>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead className="w-10">
                  <input
                    type="checkbox"
                    className="size-4 accent-[var(--brand-primary)]"
                    aria-label="Выбрать все заявки на странице"
                    checked={allSelected}
                    onChange={onToggleSelectAll}
                  />
              </TableHead>
              <TableHead>{sortableHeader(sort, dir, 'createdAt', 'Создана', onToggleSort)}</TableHead>
              <TableHead>{sortableHeader(sort, dir, 'client', 'Клиент', onToggleSort)}</TableHead>
              <TableHead>{sortableHeader(sort, dir, 'car', 'Авто', onToggleSort)}</TableHead>
              <TableHead>Проблема</TableHead>
              <TableHead>Источник</TableHead>
              <TableHead>
                <HintLabel hint="Оценка ИИ по симптомам, не приоритет сервиса">Срочность</HintLabel>
              </TableHead>
              <TableHead>{sortableHeader(sort, dir, 'status', 'Статус', onToggleSort)}</TableHead>
              <TableHead>Ответственный</TableHead>
              <TableHead>Запись</TableHead>
              <TableHead className="w-12">
                <span className="sr-only">Действия</span>
              </TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {requests.map((item) => {
              const urgency = getRequestUrgency(item.consultationSession);
              const confidence = getRequestConfidence(item.consultationSession);
              const phone = item.client?.phone || item.guestPhone;
              const detailPath = `${requestBasePath}/${item.id}`;
              const sla = slaLabel(item);
              const car = `${item.snapshotMake || ''} ${item.snapshotModel || ''}`.trim();
              const clientName = item.client?.fullName || item.guestName || 'Гость';
              const source = requestSourceLabel(item.consultationSession, item.clientId);
              const bookingHint =
                item.status === 'SCHEDULED' ? 'Назначена' : item.status === 'COMPLETED' ? 'Была' : '—';
              const tone = rowTone(item, sla, urgency);
                  const showAiGap =
                    !sla && !urgency && confidence == null && (item.status === 'NEW' || item.status === 'IN_PROGRESS');
                  return (
                    <TableRow
                      key={item.id}
                      className="queue-row"
                      data-tone={tone}
                      data-state={selectedIds.includes(item.id) ? 'selected' : undefined}
                      onClick={(event) => {
                        if (isRowChrome(event.target)) return;
                        navigate(detailPath);
                      }}
                    >
                      <TableCell>
                        <input
                          type="checkbox"
                          className="size-4 accent-[var(--brand-primary)]"
                          aria-label={`Выбрать заявку №${formatRequestNumber(item.id)}`}
                          checked={selectedIds.includes(item.id)}
                          onChange={() => onToggleSelected(item.id)}
                        />
                      </TableCell>
                      <TableCell className="queue-created">
                        <span className="queue-date-cell">
                          <span className="tabular-nums">{formatRelativeTime(item.createdAt)}</span>
                          <span className="queue-request-id tnum">
                            №{formatRequestNumber(item.id)}
                          </span>
                          <span className="queue-date-sub tabular-nums">
                            {new Date(item.createdAt).toLocaleDateString('ru-RU', {
                              day: '2-digit',
                              month: '2-digit',
                              hour: '2-digit',
                              minute: '2-digit',
                            })}
                          </span>
                        </span>
                      </TableCell>
                      <TableCell>
                        <span className="queue-client-cell">
                          <Link to={detailPath} className="queue-client-name">
                            {clientName}
                          </Link>
                          {phone ? (
                            <span className="queue-phone-row">
                              <a href={`tel:${phone}`} className="min-w-0 truncate tabular-nums">
                                {phone}
                              </a>
                              <Button
                                type="button"
                                variant="ghost"
                                size="icon"
                                className="size-6 shrink-0"
                                aria-label="Скопировать номер"
                                onClick={() => onCopyPhone(phone)}
                              >
                                <Copy />
                              </Button>
                            </span>
                          ) : null}
                        </span>
                      </TableCell>
                      <TableCell>
                        <span className="queue-car-line">{car || '—'}</span>
                      </TableCell>
                      <TableCell>
                        <span className="queue-problem-cell" title={item.snapshotSymptoms || undefined}>
                          {item.snapshotSymptoms?.slice(0, 72) || '—'}
                        </span>
                      </TableCell>
                      <TableCell>
                        <span className="queue-source-cell">{source}</span>
                      </TableCell>
                      <TableCell>
                        <span className="queue-signal-cell">
                          {sla ? (
                            <span className="queue-sla-overdue" title="Просрочен срок первого ответа">
                              {sla}
                            </span>
                          ) : null}
                          {urgency && urgency !== 'low' ? (
                            <HintTooltip hint={urgencyHint(urgency)}>
                              <Badge variant={urgencyVariant(urgency)}>
                                {URGENCY_LABELS[urgency] || urgency}
                                {confidence != null ? ` ${confidence}%` : ''}
                              </Badge>
                            </HintTooltip>
                          ) : null}
                          {!sla && (!urgency || urgency === 'low') && confidence != null ? (
                            <span className="queue-ai-meta">ИИ {confidence}%</span>
                          ) : null}
                          {showAiGap ? <span className="queue-ai-meta">нет оценки</span> : null}
                        </span>
                      </TableCell>
                  <TableCell>
                    <HintTooltip hint={QUEUE_STATUS_HINTS[item.status]}>
                      <Badge variant={statusVariant(item.status)}>{SERVICE_REQUEST_STATUS_LABELS[item.status]}</Badge>
                    </HintTooltip>
                  </TableCell>
                  <TableCell>
                    {item.assignedManager?.fullName || (
                      <span className="text-muted-foreground">Не назначен</span>
                    )}
                  </TableCell>
                  <TableCell>
                    <span className="queue-booking-cell">{bookingHint}</span>
                  </TableCell>
                  <TableCell>
                    <span className="queue-actions-cell">
                      {phone ? (
                        <Button asChild variant="ghost" size="icon" className="size-8">
                          <a href={`tel:${phone}`} aria-label="Позвонить">
                            <Phone />
                          </a>
                        </Button>
                      ) : null}
                      <ChevronRight className="size-4 text-muted-foreground" aria-hidden />
                    </span>
                  </TableCell>
                </TableRow>
              );
            })}
          </TableBody>
        </Table>
      </div>

      <div className="queue-card-list">
        {requests.map((item) => {
          const phone = item.client?.phone || item.guestPhone;
          const sla = slaLabel(item);
          const urgency = getRequestUrgency(item.consultationSession);
          const car = `${item.snapshotMake || ''} ${item.snapshotModel || ''}`.trim();
          const detailPath = `${requestBasePath}/${item.id}`;
          return (
            <article
              key={item.id}
              className="queue-card"
              data-tone={rowTone(item, sla, urgency)}
              data-state={selectedIds.includes(item.id) ? 'selected' : undefined}
            >
              <span className="queue-card-top">
                <label className="queue-card-check">
                  <input
                    type="checkbox"
                    className="size-4 accent-[var(--brand-primary)]"
                    aria-label={`Выбрать заявку №${formatRequestNumber(item.id)}`}
                    checked={selectedIds.includes(item.id)}
                    onChange={() => onToggleSelected(item.id)}
                  />
                </label>
                <Link to={detailPath} className="queue-client-name">
                  {item.client?.fullName || item.guestName || 'Гость'}
                </Link>
                <Badge variant={statusVariant(item.status)}>{SERVICE_REQUEST_STATUS_LABELS[item.status]}</Badge>
              </span>
              <Link to={detailPath} className="queue-card-meta">
                {car || 'Авто не указано'}
                <span className="tabular-nums">{formatRelativeTime(item.createdAt)}</span>
              </Link>
              <Link to={detailPath} className="queue-card-problem">
                {item.snapshotSymptoms?.slice(0, 90) || 'Без описания'}
              </Link>
              {phone ? (
                <span className="queue-card-phone-row">
                  <a href={`tel:${phone}`} className="queue-card-phone tabular-nums">
                    {phone}
                  </a>
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    className="size-8"
                    aria-label="Скопировать номер"
                    onClick={() => onCopyPhone(phone)}
                  >
                    <Copy />
                  </Button>
                </span>
              ) : null}
              {sla ? <span className="queue-sla-overdue">{sla}</span> : null}
            </article>
          );
        })}
      </div>
    </>
  );
}

function sortableHeader(
  sort: SortKey,
  dir: 'asc' | 'desc',
  key: SortKey,
  label: string,
  onToggle: (key: SortKey) => void,
) {
  const active = sort === key;
  return (
    <button
      type="button"
      className={`queue-sort-btn${active ? ' is-active' : ''}`}
      onClick={() => onToggle(key)}
      aria-label={`Сортировать по «${label}»`}
    >
      {label}
      {active ? dir === 'asc' ? <ArrowUp className="size-3.5" /> : <ArrowDown className="size-3.5" /> : null}
    </button>
  );
}
