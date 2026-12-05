import { useMemo, useState } from 'react';
import { RefreshCw } from 'lucide-react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useSearchParams } from 'react-router-dom';
import {
  cancelIntegrationJob,
  getIntegrationJob,
  listAllIntegrationJobs,
  listIntegrations,
  retryIntegrationJob,
} from '../../api/integrations';
import { IntegrationJobDetailSheet } from '../../components/admin/integrations/IntegrationJobDetailSheet';
import { IntegrationJobsTable, type JobsTableRow } from '../../components/admin/integrations/IntegrationJobsTable';
import { PageHeader } from '../../components/layout/dashboard/PageHeader';
import { Alert } from '../../components/ui/Alert';
import { Button } from '../../components/ui/Button';
import { ConfirmDialog } from '../../components/ui/ConfirmDialog';
import { EmptyState } from '../../components/ui/EmptyState';
import { ErrorState } from '../../components/ui/ErrorState';
import { FormField } from '../../components/forms/FormField';
import { Input } from '../../components/ui/Input';
import { Loader } from '../../components/ui/Loader';
import { Pagination } from '../../components/ui/Pagination';
import { Select } from '../../components/ui/Select';
import {
  humanizeJobError,
  integrationEventTypeLabel,
  jobCanCancel,
  jobCanRetry,
  summarizeJobsFromApi,
} from '../../lib/integrationsJobsUi';
import { toast } from '../../lib/toast';
import { usePageMeta } from '../../hooks/usePageMeta';
import type { IntegrationJob, IntegrationJobStatus } from '../../types/integration';

const KPI_ITEMS = [
  { key: 'total' as const, label: 'Всего', tone: '' },
  { key: 'pending' as const, label: 'Ожидают', tone: '' },
  { key: 'processing' as const, label: 'Выполняются', tone: 'is-info' },
  { key: 'succeeded' as const, label: 'Успешно', tone: 'is-ok' },
  { key: 'failed' as const, label: 'Ошибки', tone: 'is-danger' },
  { key: 'attention' as const, label: 'Требуют внимания', tone: 'is-warn' },
];

const STATUS_TABS: Array<{ id: '' | IntegrationJobStatus; label: string }> = [
  { id: '', label: 'Все' },
  { id: 'PENDING', label: 'Ожидают' },
  { id: 'PROCESSING', label: 'Выполняются' },
  { id: 'RETRYING', label: 'Повтор' },
  { id: 'SUCCEEDED', label: 'Успешно' },
  { id: 'FAILED', label: 'Ошибки' },
  { id: 'DEAD_LETTER', label: 'Требуют внимания' },
  { id: 'CANCELLED', label: 'Отменены' },
];

type PendingConfirm =
  | { kind: 'retry'; job: IntegrationJob }
  | { kind: 'cancel'; job: IntegrationJob }
  | { kind: 'bulk-retry'; count: number }
  | { kind: 'bulk-cancel'; count: number };

const PAGE_SIZE = 25;

export function AdminIntegrationJobsPage() {
  usePageMeta({
    title: 'Очередь',
    description: 'Мониторинг фоновых заданий передачи данных во внешние системы.',
  });

  const [searchParams, setSearchParams] = useSearchParams();
  const queryClient = useQueryClient();

  const connectionId = searchParams.get('connectionId') || '';
  const status = (searchParams.get('status') || '') as '' | IntegrationJobStatus;
  const q = searchParams.get('q') || '';
  const entityType = searchParams.get('entityType') || '';
  const page = Math.max(1, Number(searchParams.get('page') || '1') || 1);
  const createdFrom = searchParams.get('from') || '';
  const createdTo = searchParams.get('to') || '';

  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [detailId, setDetailId] = useState<string | null>(null);
  const [pendingConfirm, setPendingConfirm] = useState<PendingConfirm | null>(null);
  const [actionBusy, setActionBusy] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);
  const [bulkBusy, setBulkBusy] = useState(false);

  const connectionsQuery = useQuery({
    queryKey: ['admin-integrations'],
    queryFn: () => listIntegrations(),
  });

  const jobsQuery = useQuery({
    queryKey: ['admin-integration-jobs', connectionId, status, q, entityType, page, createdFrom, createdTo],
    queryFn: () =>
      listAllIntegrationJobs({
        connectionId: connectionId || undefined,
        status: status || undefined,
        entityType: entityType || undefined,
        q: q || undefined,
        createdFrom: createdFrom ? new Date(`${createdFrom}T00:00:00`).toISOString() : undefined,
        createdTo: createdTo ? new Date(`${createdTo}T23:59:59`).toISOString() : undefined,
        page,
        pageSize: PAGE_SIZE,
      }),
    refetchInterval: 15_000,
    refetchIntervalInBackground: false,
  });

  const detailQuery = useQuery({
    queryKey: ['admin-integration-job', detailId],
    queryFn: () => getIntegrationJob(detailId!),
    enabled: !!detailId,
  });

  const connections = connectionsQuery.data ?? [];
  const connectionById = useMemo(
    () => Object.fromEntries(connections.map((c) => [c.id, c])),
    [connections],
  );

  const stats = summarizeJobsFromApi(jobsQuery.data?.summary);
  const jobs: JobsTableRow[] = useMemo(
    () =>
      (jobsQuery.data?.items ?? []).map((job) => ({
        ...job,
        connectionProvider: connectionById[job.connectionId]?.provider,
      })),
    [jobsQuery.data?.items, connectionById],
  );

  const loading = jobsQuery.isPending && !jobsQuery.data;
  const loadError = jobsQuery.error instanceof Error ? jobsQuery.error.message : null;
  const isFetching = jobsQuery.isFetching;

  function patchParams(patch: Record<string, string | null>) {
    const next = new URLSearchParams(searchParams);
    for (const [key, value] of Object.entries(patch)) {
      if (!value) next.delete(key);
      else next.set(key, value);
    }
    if (!('page' in patch)) next.set('page', '1');
    setSearchParams(next, { replace: true });
    setSelected(new Set());
  }

  async function refetchJobs() {
    await queryClient.invalidateQueries({ queryKey: ['admin-integration-jobs'] });
    if (detailId) await queryClient.invalidateQueries({ queryKey: ['admin-integration-job', detailId] });
  }

  const visibleIds = jobs.map((j) => j.id);
  const allSelected = visibleIds.length > 0 && visibleIds.every((id) => selected.has(id));

  function toggleAll() {
    if (allSelected) setSelected(new Set());
    else setSelected(new Set(visibleIds));
  }

  function toggleOne(id: string) {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  const selectedRetryCount = jobs.filter((j) => selected.has(j.id) && jobCanRetry(j.status)).length;
  const selectedCancelCount = jobs.filter((j) => selected.has(j.id) && jobCanCancel(j.status)).length;

  async function runRetry(job: IntegrationJob) {
    setActionBusy(true);
    setActionError(null);
    try {
      await retryIntegrationJob(job.id);
      toast.success('Задание поставлено на повторное выполнение');
      await refetchJobs();
    } catch (e) {
      setActionError(e instanceof Error ? e.message : 'Не удалось повторить задание');
    } finally {
      setActionBusy(false);
      setPendingConfirm(null);
    }
  }

  async function runCancel(job: IntegrationJob) {
    setActionBusy(true);
    setActionError(null);
    try {
      await cancelIntegrationJob(job.id);
      toast.success('Задание отменено');
      if (detailId === job.id) setDetailId(null);
      await refetchJobs();
    } catch (e) {
      setActionError(e instanceof Error ? e.message : 'Не удалось отменить задание');
    } finally {
      setActionBusy(false);
      setPendingConfirm(null);
    }
  }

  async function runBulkRetry() {
    const targets = jobs.filter((j) => selected.has(j.id) && jobCanRetry(j.status));
    if (!targets.length) return;
    setBulkBusy(true);
    let ok = 0;
    let fail = 0;
    for (const job of targets) {
      try {
        await retryIntegrationJob(job.id);
        ok += 1;
      } catch {
        fail += 1;
      }
    }
    setBulkBusy(false);
    setPendingConfirm(null);
    toast.info(`Повтор: успешно ${ok}, ошибок ${fail}`);
    await refetchJobs();
  }

  async function runBulkCancel() {
    const targets = jobs.filter((j) => selected.has(j.id) && jobCanCancel(j.status));
    if (!targets.length) return;
    setBulkBusy(true);
    let ok = 0;
    let fail = 0;
    for (const job of targets) {
      try {
        await cancelIntegrationJob(job.id);
        ok += 1;
      } catch {
        fail += 1;
      }
    }
    setBulkBusy(false);
    setPendingConfirm(null);
    toast.info(`Отмена: успешно ${ok}, ошибок ${fail}`);
    setSelected(new Set());
    await refetchJobs();
  }

  if (loading) return <Loader />;
  if (loadError && !jobsQuery.data) return <ErrorState message={loadError} onRetry={() => void refetchJobs()} />;

  const connectionFilterLabel =
    connectionId && connectionById[connectionId] ? connectionById[connectionId].name : 'Все подключения';

  return (
    <div className="stack dashboard-page integrations-jobs-studio">
      <PageHeader
        title="Очередь"
        description="Мониторинг фоновых заданий интеграций: ожидание, выполнение, ошибки и повторные попытки."
        actions={
          <Button variant="secondary" onClick={() => void refetchJobs()} disabled={isFetching}>
            <RefreshCw size={16} className={isFetching ? 'integrations-spin' : undefined} aria-hidden />
            Обновить
          </Button>
        }
      />

      {actionError ? <Alert kind="error">{actionError}</Alert> : null}

      <p className="integrations-jobs-kpi-note muted">
        Сводка по текущей выборке (учитывает фильтры; не вся история БД).
      </p>

      <div className="integrations-jobs-kpi" role="list">
        {KPI_ITEMS.map((item) => (
          <div key={item.key} role="listitem" className={`integrations-kpi-card ${item.tone}`}>
            <span className="integrations-kpi-label">{item.label}</span>
            <span className="integrations-kpi-value">{stats[item.key]}</span>
          </div>
        ))}
      </div>

      <div className="integrations-panel integrations-jobs-filters">
        <div className="integrations-jobs-filters-row">
          <FormField label="Поиск" htmlFor="jobs-q">
            <Input
              id="jobs-q"
              value={q}
              placeholder="ID, заявка, код ошибки, подключение…"
              onChange={(e) => patchParams({ q: e.target.value || null })}
            />
          </FormField>
          <FormField label="Подключение" htmlFor="jobs-conn">
            <Select
              id="jobs-conn"
              value={connectionId}
              onChange={(e) => patchParams({ connectionId: e.target.value || null })}
            >
              <option value="">Все подключения</option>
              {connections.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </Select>
          </FormField>
          <FormField label="Тип сущности" htmlFor="jobs-entity">
            <Select
              id="jobs-entity"
              value={entityType}
              onChange={(e) => patchParams({ entityType: e.target.value || null })}
            >
              <option value="">Все типы</option>
              <option value="service_request">Заявка</option>
            </Select>
          </FormField>
          <FormField label="С" htmlFor="jobs-from">
            <Input id="jobs-from" type="date" value={createdFrom} onChange={(e) => patchParams({ from: e.target.value || null })} />
          </FormField>
          <FormField label="По" htmlFor="jobs-to">
            <Input id="jobs-to" type="date" value={createdTo} onChange={(e) => patchParams({ to: e.target.value || null })} />
          </FormField>
          <Button
            variant="ghost"
            type="button"
            onClick={() =>
              setSearchParams({}, { replace: true })
            }
          >
            Сбросить
          </Button>
        </div>
        <div className="integrations-catalog-tabs integrations-jobs-tabs" role="tablist" aria-label="Статус заданий">
          {STATUS_TABS.map((tab) => (
            <button
              key={tab.id || 'all'}
              type="button"
              role="tab"
              aria-selected={status === tab.id}
              className={`integrations-catalog-tab${status === tab.id ? ' is-active' : ''}`}
              onClick={() => patchParams({ status: tab.id || null })}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      <div className="integrations-panel">
        <div className="integrations-panel-head">
          <h2>Задания</h2>
          <span className="muted integrations-jobs-filter-hint">{connectionFilterLabel}</span>
        </div>

        {selected.size > 0 ? (
          <div className="integrations-jobs-bulk" role="status">
            <span>
              Выбрано {selected.size} на странице ({selectedRetryCount} к повтору, {selectedCancelCount} к отмене)
            </span>
            <div className="row gap-sm">
              <Button
                variant="secondary"
                disabled={!selectedRetryCount || bulkBusy}
                onClick={() => setPendingConfirm({ kind: 'bulk-retry', count: selectedRetryCount })}
              >
                Повторить
              </Button>
              <Button
                variant="ghost"
                disabled={!selectedCancelCount || bulkBusy}
                onClick={() => setPendingConfirm({ kind: 'bulk-cancel', count: selectedCancelCount })}
              >
                Отменить
              </Button>
              <Button variant="ghost" onClick={() => setSelected(new Set())}>
                Снять выделение
              </Button>
            </div>
          </div>
        ) : null}

        {!jobs.length ? (
          <EmptyState
            title="Заданий нет"
            description="По выбранным фильтрам задания не найдены. Сбросьте фильтры или дождитесь новых операций синхронизации."
          />
        ) : (
          <IntegrationJobsTable
            jobs={jobs}
            selected={selected}
            allSelected={allSelected}
            onToggleAll={toggleAll}
            onToggle={toggleOne}
            onOpen={(job) => setDetailId(job.id)}
            onRetry={(job) => setPendingConfirm({ kind: 'retry', job })}
            onCancel={(job) => setPendingConfirm({ kind: 'cancel', job })}
            busyId={actionBusy ? detailId : null}
          />
        )}

        {jobsQuery.data && jobsQuery.data.total > PAGE_SIZE ? (
          <div className="integrations-jobs-pagination">
            <Pagination
              page={page}
              total={jobsQuery.data.total}
              pageSize={PAGE_SIZE}
              onChange={(p) => patchParams({ page: String(p) })}
            />
          </div>
        ) : null}
      </div>

      <IntegrationJobDetailSheet
        open={!!detailId}
        jobId={detailId}
        detail={detailQuery.data ?? null}
        loading={detailQuery.isPending}
        connectionProvider={detailId ? connectionById[detailQuery.data?.connectionId || '']?.provider : undefined}
        onClose={() => setDetailId(null)}
        onRetry={() => detailQuery.data && setPendingConfirm({ kind: 'retry', job: detailQuery.data })}
        onCancel={() => detailQuery.data && setPendingConfirm({ kind: 'cancel', job: detailQuery.data })}
        actionBusy={actionBusy}
      />

      <ConfirmDialog
        open={!!pendingConfirm}
        title={
          pendingConfirm?.kind === 'retry'
            ? 'Повторить задание?'
            : pendingConfirm?.kind === 'cancel'
              ? 'Отменить задание?'
              : pendingConfirm?.kind === 'bulk-retry'
                ? `Повторить ${pendingConfirm.count} заданий?`
                : pendingConfirm?.kind === 'bulk-cancel'
                  ? `Отменить ${pendingConfirm.count} заданий?`
                  : ''
        }
        text={
          pendingConfirm?.kind === 'retry' || pendingConfirm?.kind === 'cancel'
            ? `${integrationEventTypeLabel(pendingConfirm.job.eventType)} · ${pendingConfirm.job.connectionName || 'Подключение'}. ${humanizeJobError(pendingConfirm.job.lastErrorCode, pendingConfirm.job.lastErrorMessage)}. ${
                pendingConfirm.kind === 'retry'
                  ? 'Задание будет поставлено в очередь. Повтор не гарантирует отсутствие дубля во внешней системе, если предыдущий запрос уже был принят.'
                  : 'Автоматические повторы прекратятся. Уже выполняющийся HTTP-запрос backend не прерывает.'
              }`
            : pendingConfirm?.kind === 'bulk-retry'
              ? 'Будут повторены только задания в допустимых статусах. Результат будет показан по каждому заданию.'
              : pendingConfirm?.kind === 'bulk-cancel'
                ? 'Будут отменены только задания в допустимых статусах.'
                : ''
        }
        confirmLabel={
          pendingConfirm?.kind === 'cancel' || pendingConfirm?.kind === 'bulk-cancel' ? 'Отменить' : 'Повторить'
        }
        onCancel={() => setPendingConfirm(null)}
        onConfirm={() => {
          if (!pendingConfirm) return;
          if (pendingConfirm.kind === 'retry') void runRetry(pendingConfirm.job);
          else if (pendingConfirm.kind === 'cancel') void runCancel(pendingConfirm.job);
          else if (pendingConfirm.kind === 'bulk-retry') void runBulkRetry();
          else if (pendingConfirm.kind === 'bulk-cancel') void runBulkCancel();
        }}
      />
    </div>
  );
}