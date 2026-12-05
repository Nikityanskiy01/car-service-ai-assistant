import { Link } from 'react-router-dom';
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from '../../console/ui/sheet';
import { Button } from '../../ui/Button';
import { Loader } from '../../ui/Loader';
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
import type { IntegrationJobDetail, IntegrationProvider } from '../../../types/integration';

type Props = {
  open: boolean;
  jobId: string | null;
  detail: IntegrationJobDetail | null;
  loading: boolean;
  connectionProvider?: IntegrationProvider;
  onClose: () => void;
  onRetry: () => void;
  onCancel: () => void;
  actionBusy: boolean;
};

export function IntegrationJobDetailSheet({
  open,
  jobId,
  detail,
  loading,
  connectionProvider,
  onClose,
  onRetry,
  onCancel,
  actionBusy,
}: Props) {
  const job = detail && jobId === detail.id ? detail : null;
  const provider = connectionProvider || (job?.connectionProvider as IntegrationProvider | undefined);

  return (
    <Sheet open={open} onOpenChange={(next) => !next && onClose()}>
      <SheetContent side="right" className="integrations-job-sheet gap-0 p-0">
        <SheetHeader className="integrations-job-sheet-head">
          <SheetTitle>Задание синхронизации</SheetTitle>
          <SheetDescription className="sr-only">Подробности фонового задания интеграции</SheetDescription>
        </SheetHeader>
        <div className="integrations-job-sheet-body">
          {loading && !job ? <Loader /> : null}
          {job ? (
            <>
              <section className="integrations-job-sheet-section">
                <div className="integrations-job-sheet-hero">
                  {provider ? <IntegrationProviderMark provider={provider} size="md" /> : null}
                  <div>
                    <h3>{integrationEventTypeLabel(job.eventType)}</h3>
                    <p className="muted">{job.connectionName}</p>
                    <IntegrationJobStatusBadge status={job.status} />
                  </div>
                </div>
                <dl className="integrations-detail-meta">
                  <div>
                    <dt>Идентификатор</dt>
                    <dd className="integrations-job-mono">{job.id}</dd>
                  </div>
                  <div>
                    <dt>Тип сущности</dt>
                    <dd>{integrationEntityTypeLabel(job.entityType)}</dd>
                  </div>
                  <div>
                    <dt>Создано</dt>
                    <dd>{formatIntegrationWhen(job.createdAt)}</dd>
                  </div>
                  <div>
                    <dt>Изменено</dt>
                    <dd>{formatIntegrationWhen(job.updatedAt)}</dd>
                  </div>
                  <div>
                    <dt>Попытки</dt>
                    <dd>{formatAttemptProgress(job.attemptCount)}</dd>
                  </div>
                  <div>
                    <dt>Следующая попытка</dt>
                    <dd>{job.nextAttemptAt ? formatIntegrationWhen(job.nextAttemptAt) : '—'}</dd>
                  </div>
                </dl>
              </section>

              {(job.lastErrorCode || job.lastErrorMessage) && (
                <section className="integrations-job-sheet-section">
                  <h4>Последняя ошибка</h4>
                  <p>{humanizeJobError(job.lastErrorCode, job.lastErrorMessage)}</p>
                  {job.lastErrorCode ? <p className="muted integrations-job-mono">{job.lastErrorCode}</p> : null}
                </section>
              )}

              <section className="integrations-job-sheet-section">
                <h4>История попыток</h4>
                {job.attempts?.length ? (
                  <ol className="integrations-job-attempts">
                    {job.attempts.map((attempt, index) => (
                      <li key={attempt.id}>
                        <span className="integrations-job-attempt-no">#{job.attempts.length - index}</span>
                        <span>{formatIntegrationWhen(attempt.startedAt)}</span>
                        <span className={attempt.success ? 'text-success' : 'text-danger'}>
                          {attempt.success ? 'Успех' : 'Ошибка'}
                        </span>
                        {attempt.durationMs != null ? <span className="muted">{attempt.durationMs} мс</span> : null}
                        {!attempt.success && attempt.errorMessage ? (
                          <p className="muted">{humanizeJobError(attempt.errorCode, attempt.errorMessage)}</p>
                        ) : null}
                      </li>
                    ))}
                  </ol>
                ) : (
                  <p className="muted">Попыток выполнения пока нет.</p>
                )}
              </section>

              <section className="integrations-job-sheet-section">
                <h4>Связанные объекты</h4>
                <ul className="integrations-job-links">
                  <li>
                    <Link to={`/dashboard/admin/integrations/${job.connectionId}`}>Подключение</Link>
                  </li>
                  {job.entityType === 'service_request' ? (
                    <li>
                      <Link to={`/dashboard/admin/operations/requests/${job.entityId}`}>Исходная заявка</Link>
                    </li>
                  ) : null}
                  {job.externalEntityId ? (
                    <li>
                      Внешний ID: <span className="integrations-job-mono">{job.externalEntityId}</span>
                      {job.externalUrl ? (
                        <>
                          {' '}
                          <a href={job.externalUrl} target="_blank" rel="noreferrer">
                            Открыть
                          </a>
                        </>
                      ) : null}
                    </li>
                  ) : null}
                </ul>
              </section>

              <div className="integrations-job-sheet-actions">
                {jobCanRetry(job.status) ? (
                  <Button disabled={actionBusy} onClick={onRetry}>
                    Повторить
                  </Button>
                ) : null}
                {jobCanCancel(job.status) ? (
                  <Button variant="ghost" disabled={actionBusy} onClick={onCancel}>
                    Отменить
                  </Button>
                ) : null}
              </div>
            </>
          ) : !loading ? (
            <p className="muted">Задание не найдено.</p>
          ) : null}
        </div>
      </SheetContent>
    </Sheet>
  );
}