import { useEffect, useMemo, useState } from 'react';
import { RefreshCw } from 'lucide-react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useSearchParams } from 'react-router-dom';
import {
  getIntegrationConflict,
  listAllIntegrationConflicts,
  listIntegrations,
  resolveIntegrationConflict,
} from '../../api/integrations';
import { IntegrationConflictDetailPanel } from '../../components/admin/integrations/IntegrationConflictDetailPanel';
import { IntegrationConflictsList } from '../../components/admin/integrations/IntegrationConflictsList';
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
  resolveConfirmText,
  resolveSuccessToast,
  summarizeConflictsFromApi,
  type ConflictResolutionId,
} from '../../lib/integrationsConflictsUi';
import { toast } from '../../lib/toast';
import { usePageMeta } from '../../hooks/usePageMeta';
import type { IntegrationConflict } from '../../types/integration';

const KPI_ITEMS = [
  { key: 'open' as const, label: 'Открытые', tone: 'is-warn' },
  { key: 'postponed' as const, label: 'Отложенные', tone: '' },
  { key: 'resolved' as const, label: 'Разрешённые', tone: 'is-ok' },
  { key: 'connectionsWithOpen' as const, label: 'Подключений с конфликтами', tone: 'is-info' },
];

type Bucket = 'open' | 'postponed' | 'resolved' | 'all';

const STATUS_TABS: Array<{ id: Bucket; label: string }> = [
  { id: 'open', label: 'Открытые' },
  { id: 'postponed', label: 'Отложенные' },
  { id: 'resolved', label: 'Разрешённые' },
  { id: 'all', label: 'Все' },
];

const PAGE_SIZE = 25;

export function AdminIntegrationConflictsPage() {
  usePageMeta({
    title: 'Конфликты',
    description: 'Расхождения данных между сервисом и внешними CRM: сравнение и фиксация решения администратора.',
  });

  const [searchParams, setSearchParams] = useSearchParams();
  const queryClient = useQueryClient();

  const connectionId = searchParams.get('connectionId') || '';
  const bucket = (searchParams.get('bucket') || 'open') as Bucket;
  const q = searchParams.get('q') || '';
  const entityType = searchParams.get('entityType') || '';
  const field = searchParams.get('field') || '';
  const page = Math.max(1, Number(searchParams.get('page') || '1') || 1);
  const createdFrom = searchParams.get('from') || '';
  const createdTo = searchParams.get('to') || '';

  const selectedId = searchParams.get('conflictId') || '';
  const [selectedResolution, setSelectedResolution] = useState<ConflictResolutionId | null>(null);
  const [pendingResolve, setPendingResolve] = useState(false);
  const [resolveBusy, setResolveBusy] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);

  const connectionsQuery = useQuery({
    queryKey: ['admin-integrations'],
    queryFn: () => listIntegrations(),
  });

  const conflictsQuery = useQuery({
    queryKey: ['admin-integration-conflicts', connectionId, bucket, q, entityType, field, page, createdFrom, createdTo],
    queryFn: () =>
      listAllIntegrationConflicts({
        connectionId: connectionId || undefined,
        bucket: bucket === 'all' ? undefined : bucket,
        entityType: entityType || undefined,
        field: field || undefined,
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
    queryKey: ['admin-integration-conflict', selectedId],
    queryFn: () => getIntegrationConflict(selectedId),
    enabled: !!selectedId,
  });

  const connections = connectionsQuery.data ?? [];
  const conflicts = conflictsQuery.data?.items ?? [];
  const stats = summarizeConflictsFromApi(conflictsQuery.data?.summary);

  const selectedFromList = useMemo(
    () => conflicts.find((c) => c.id === selectedId) ?? null,
    [conflicts, selectedId],
  );
  const activeConflict: IntegrationConflict | null = detailQuery.data ?? selectedFromList;

  const loading = conflictsQuery.isPending && !conflictsQuery.data;
  const loadError = conflictsQuery.error instanceof Error ? conflictsQuery.error.message : null;
  const isFetching = conflictsQuery.isFetching;

  function patchParams(patch: Record<string, string | null>) {
    const next = new URLSearchParams(searchParams);
    for (const [key, value] of Object.entries(patch)) {
      if (!value) next.delete(key);
      else next.set(key, value);
    }
    if (!('page' in patch)) next.set('page', '1');
    setSearchParams(next, { replace: true });
  }

  function selectConflict(id: string) {
    setSelectedResolution(null);
    patchParams({ conflictId: id });
  }

  useEffect(() => {
    if (loading || !conflicts.length) return;
    if (selectedId && conflicts.some((c) => c.id === selectedId)) return;
    const firstId = conflicts[0]?.id;
    if (firstId) patchParams({ conflictId: firstId });
    // eslint-disable-next-line react-hooks/exhaustive-deps -- auto-pick first row once per filter result
  }, [conflictsQuery.dataUpdatedAt, loading, conflicts.length, selectedId]);

  async function refetchAll() {
    await queryClient.invalidateQueries({ queryKey: ['admin-integration-conflicts'] });
    if (selectedId) await queryClient.invalidateQueries({ queryKey: ['admin-integration-conflict', selectedId] });
  }

  function openResolveConfirm() {
    if (!activeConflict || !selectedResolution) return;
    setPendingResolve(true);
  }

  async function runResolve() {
    if (!activeConflict || !selectedResolution) return;
    setResolveBusy(true);
    setActionError(null);
    try {
      await resolveIntegrationConflict(activeConflict.id, selectedResolution);
      toast.success(resolveSuccessToast(selectedResolution));
      setSelectedResolution(null);
      setPendingResolve(false);
      await refetchAll();
    } catch (e) {
      setActionError(e instanceof Error ? e.message : 'Не удалось обновить конфликт');
    } finally {
      setResolveBusy(false);
    }
  }

  if (loading) return <Loader />;
  if (loadError && !conflictsQuery.data) {
    return <ErrorState message={loadError} onRetry={() => void refetchAll()} />;
  }

  const connectionFilterLabel =
    connectionId && connections.find((c) => c.id === connectionId)?.name
      ? connections.find((c) => c.id === connectionId)!.name
      : 'Все подключения';

  const externalLabel = activeConflict?.connectionName || 'Внешняя система';

  return (
    <div className="stack dashboard-page integrations-conflicts-studio">
      <PageHeader
        title="Конфликты"
        description="Сравнение расхождений между локальными данными и внешними CRM и фиксация административного решения."
        actions={
          <Button variant="secondary" onClick={() => void refetchAll()} disabled={isFetching}>
            <RefreshCw size={16} className={isFetching ? 'integrations-spin' : undefined} aria-hidden />
            Обновить
          </Button>
        }
      />

      {actionError ? <Alert kind="error">{actionError}</Alert> : null}

      <p className="integrations-jobs-kpi-note muted">
        Сводка по текущей выборке (учитывает фильтры; не вся история БД).
      </p>

      <div className="integrations-conflicts-kpi" role="list">
        {KPI_ITEMS.map((item) => (
          <div key={item.key} role="listitem" className={`integrations-kpi-card ${item.tone}`}>
            <span className="integrations-kpi-label">{item.label}</span>
            <span className="integrations-kpi-value">{stats[item.key]}</span>
          </div>
        ))}
      </div>

      <div className="integrations-panel integrations-jobs-filters">
        <div className="integrations-conflicts-filters-row">
          <FormField label="Поиск" htmlFor="conflicts-q">
            <Input
              id="conflicts-q"
              value={q}
              placeholder="Подключение, поле, значение, ID…"
              onChange={(e) => patchParams({ q: e.target.value || null })}
            />
          </FormField>
          <FormField label="Подключение" htmlFor="conflicts-conn">
            <Select
              id="conflicts-conn"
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
          <FormField label="Тип сущности" htmlFor="conflicts-entity">
            <Select
              id="conflicts-entity"
              value={entityType}
              onChange={(e) => patchParams({ entityType: e.target.value || null })}
            >
              <option value="">Все типы</option>
              <option value="service_request">Заявка</option>
              <option value="contact">Контакт</option>
            </Select>
          </FormField>
          <FormField label="Поле" htmlFor="conflicts-field">
            <Input
              id="conflicts-field"
              value={field}
              placeholder="phone, status…"
              onChange={(e) => patchParams({ field: e.target.value || null })}
            />
          </FormField>
          <FormField label="С" htmlFor="conflicts-from">
            <Input
              id="conflicts-from"
              type="date"
              value={createdFrom}
              onChange={(e) => patchParams({ from: e.target.value || null })}
            />
          </FormField>
          <FormField label="По" htmlFor="conflicts-to">
            <Input
              id="conflicts-to"
              type="date"
              value={createdTo}
              onChange={(e) => patchParams({ to: e.target.value || null })}
            />
          </FormField>
          <Button variant="ghost" type="button" onClick={() => setSearchParams({}, { replace: true })}>
            Сбросить
          </Button>
        </div>
        <div className="integrations-catalog-tabs integrations-jobs-tabs" role="tablist" aria-label="Статус конфликтов">
          {STATUS_TABS.map((tab) => (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={bucket === tab.id}
              className={`integrations-catalog-tab${bucket === tab.id ? ' is-active' : ''}`}
              onClick={() => patchParams({ bucket: tab.id === 'open' ? null : tab.id })}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      <div className="integrations-conflicts-layout">
        <div className="integrations-conflicts-list-panel integrations-panel">
          <div className="integrations-panel-head">
            <h2>Список</h2>
            <span className="muted">{connectionFilterLabel}</span>
          </div>
          {!conflicts.length ? (
            <EmptyState
              title="Конфликтов нет"
              description="По выбранным фильтрам записи не найдены. Сбросьте фильтры или проверьте другие статусы."
            />
          ) : (
            <IntegrationConflictsList conflicts={conflicts} selectedId={selectedId || null} onSelect={selectConflict} />
          )}
          {conflictsQuery.data && conflictsQuery.data.total > PAGE_SIZE ? (
            <div className="integrations-jobs-pagination">
              <Pagination
                page={page}
                pageSize={PAGE_SIZE}
                total={conflictsQuery.data.total}
                onChange={(p) => patchParams({ page: String(p) })}
              />
            </div>
          ) : null}
        </div>

        <IntegrationConflictDetailPanel
          conflict={activeConflict}
          loading={!!selectedId && detailQuery.isPending && !detailQuery.data}
          resolveBusy={resolveBusy}
          selectedResolution={selectedResolution}
          onSelectResolution={setSelectedResolution}
          onResolve={openResolveConfirm}
        />
      </div>

      <ConfirmDialog
        open={pendingResolve}
        title="Разрешить конфликт?"
        text={
          activeConflict && selectedResolution
            ? resolveConfirmText(activeConflict, selectedResolution, externalLabel)
            : ''
        }
        confirmLabel="Разрешить"
        onConfirm={() => void runResolve()}
        onCancel={() => !resolveBusy && setPendingResolve(false)}
      />
    </div>
  );
}