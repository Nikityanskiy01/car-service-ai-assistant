import { ChevronRight, MoreHorizontal } from 'lucide-react';
import { Link } from 'react-router-dom';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '../../console/ui/dropdown-menu';
import { Button } from '../../ui/Button';
import { IntegrationErrorCell } from './IntegrationErrorCell';
import { IntegrationJobStatusBadge } from './IntegrationJobStatusBadge';
import { IntegrationProviderMark } from './IntegrationProviderMark';
import {
  formatAttemptProgress,
  humanizeJobError,
  integrationEntityTypeLabel,
  integrationEventTypeLabel,
  jobCanCancel,
  jobCanRetry,
} from '../../../lib/integrationsJobsUi';
import { formatIntegrationWhen } from '../../../lib/integrationsUi';
import type { IntegrationJob } from '../../../types/integration';
import type { IntegrationProvider } from '../../../types/integration';

export type JobsTableRow = IntegrationJob & {
  connectionName?: string | null;
  connectionProvider?: IntegrationProvider;
};

type Props = {
  jobs: JobsTableRow[];
  selected: Set<string>;
  onToggleAll: () => void;
  allSelected: boolean;
  onToggle: (id: string) => void;
  onOpen: (job: JobsTableRow) => void;
  onRetry: (job: JobsTableRow) => void;
  onCancel: (job: JobsTableRow) => void;
  busyId: string | null;
};

export function IntegrationJobsTable({
  jobs,
  selected,
  onToggleAll,
  allSelected,
  onToggle,
  onOpen,
  onRetry,
  onCancel,
  busyId,
}: Props) {
  return (
    <div className="table-wrap integrations-jobs-table-wrap">
      <table className="table integrations-jobs-table">
        <colgroup>
          <col className="integrations-jobs-col-check" />
          <col className="integrations-jobs-col-job" />
          <col className="integrations-jobs-col-status" />
          <col className="integrations-jobs-col-attempts" />
          <col className="integrations-jobs-col-time" />
          <col className="integrations-jobs-col-error" />
          <col className="integrations-jobs-col-actions" />
        </colgroup>
        <thead>
          <tr>
            <th scope="col">
              <input
                type="checkbox"
                checked={allSelected}
                onChange={onToggleAll}
                aria-label="Выбрать все задания на странице"
              />
            </th>
            <th scope="col">Задание</th>
            <th scope="col">Статус</th>
            <th scope="col">Попытки</th>
            <th scope="col">Обновлено</th>
            <th scope="col">Последняя ошибка</th>
            <th scope="col">
              <span className="sr-only">Действия</span>
            </th>
          </tr>
        </thead>
        <tbody>
          {jobs.map((job) => {
            const isBusy = busyId === job.id;
            const canRetry = jobCanRetry(job.status);
            const canCancel = jobCanCancel(job.status);
            return (
              <tr
                key={job.id}
                className="integrations-jobs-row"
                tabIndex={0}
                onClick={(e) => {
                  if ((e.target as HTMLElement).closest('[data-row-action]')) return;
                  onOpen(job);
                }}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && !(e.target as HTMLElement).closest('[data-row-action]')) onOpen(job);
                }}
              >
                <td data-row-action>
                  <input
                    type="checkbox"
                    checked={selected.has(job.id)}
                    onChange={() => onToggle(job.id)}
                    aria-label={`Выбрать задание ${job.id}`}
                  />
                </td>
                <td>
                  <div className="integrations-jobs-job-cell">
                    {job.connectionProvider ? (
                      <IntegrationProviderMark provider={job.connectionProvider} size="sm" />
                    ) : null}
                    <div className="integrations-jobs-job-copy">
                      <button
                        type="button"
                        className="integrations-jobs-job-title"
                        data-row-action
                        onClick={() => onOpen(job)}
                      >
                        {integrationEventTypeLabel(job.eventType)}
                      </button>
                      <span className="integrations-jobs-job-meta muted">
                        {integrationEntityTypeLabel(job.entityType)}
                        <span aria-hidden> · </span>
                        {job.connectionName || 'Подключение'}
                      </span>
                      <span className="integrations-jobs-job-id muted">{job.id.slice(0, 8)}…</span>
                    </div>
                  </div>
                </td>
                <td>
                  <IntegrationJobStatusBadge status={job.status} />
                  {job.status === 'RETRYING' && job.nextAttemptAt ? (
                    <span className="integrations-jobs-next muted" title="Следующая попытка">
                      {formatIntegrationWhen(job.nextAttemptAt)}
                    </span>
                  ) : null}
                </td>
                <td className="integrations-jobs-attempts">{formatAttemptProgress(job.attemptCount)}</td>
                <td className="integrations-jobs-time">{formatIntegrationWhen(job.updatedAt)}</td>
                <td>
                  <IntegrationErrorCell message={humanizeJobError(job.lastErrorCode, job.lastErrorMessage)} />
                </td>
                <td data-row-action>
                  <div className="integrations-row-actions">
                    <button
                      type="button"
                      className="integrations-row-open"
                      aria-label="Подробности задания"
                      onClick={() => onOpen(job)}
                    >
                      <ChevronRight size={18} aria-hidden />
                    </button>
                    <DropdownMenu>
                      <DropdownMenuTrigger asChild>
                        <Button
                          type="button"
                          variant="ghost"
                          className="integrations-row-menu-btn"
                          disabled={isBusy}
                          aria-label="Действия с заданием"
                        >
                          <MoreHorizontal size={16} aria-hidden />
                        </Button>
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align="end">
                        <DropdownMenuItem onSelect={() => onOpen(job)}>Подробности</DropdownMenuItem>
                        <DropdownMenuItem asChild>
                          <Link to={`/dashboard/admin/integrations/${job.connectionId}`}>Открыть подключение</Link>
                        </DropdownMenuItem>
                        {canRetry ? (
                          <DropdownMenuItem onSelect={() => onRetry(job)}>Повторить</DropdownMenuItem>
                        ) : null}
                        {canCancel ? (
                          <>
                            <DropdownMenuSeparator />
                            <DropdownMenuItem className="text-destructive" onSelect={() => onCancel(job)}>
                              Отменить
                            </DropdownMenuItem>
                          </>
                        ) : null}
                      </DropdownMenuContent>
                    </DropdownMenu>
                  </div>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}