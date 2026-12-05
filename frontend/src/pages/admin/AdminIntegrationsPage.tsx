import { useMemo, useState } from 'react';
import { RefreshCw } from 'lucide-react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  createIntegration,
  deleteIntegration,
  disableIntegration,
  enableIntegration,
  listIntegrations,
  testIntegration,
} from '../../api/integrations';
import { IntegrationCatalog } from '../../components/admin/integrations/IntegrationCatalog';
import { IntegrationConnectionWizard } from '../../components/admin/integrations/IntegrationConnectionWizard';
import { IntegrationConnectionsTable } from '../../components/admin/integrations/IntegrationConnectionsTable';
import { PageHeader } from '../../components/layout/dashboard/PageHeader';
import { Alert } from '../../components/ui/Alert';
import { Button } from '../../components/ui/Button';
import { ConfirmDialog } from '../../components/ui/ConfirmDialog';
import { EmptyState } from '../../components/ui/EmptyState';
import { ErrorState } from '../../components/ui/ErrorState';
import { Loader } from '../../components/ui/Loader';
import type { IntegrationCatalogCategory } from '../../lib/integrationsUi';
import { summarizeConnections } from '../../lib/integrationsUi';
import { usePageMeta } from '../../hooks/usePageMeta';
import { toast } from '../../lib/toast';
import type { IntegrationConnection, IntegrationProvider } from '../../types/integration';

type PendingAction =
  | { kind: 'toggle'; connection: IntegrationConnection; enable: boolean }
  | { kind: 'delete'; connection: IntegrationConnection };

const KPI_ITEMS = [
  { key: 'total' as const, label: 'Всего', tone: '' },
  { key: 'working' as const, label: 'Работают', tone: 'is-ok' },
  { key: 'paused' as const, label: 'Приостановлены', tone: '' },
  { key: 'attention' as const, label: 'Требуют внимания', tone: 'is-warn' },
  { key: 'setup' as const, label: 'Требуют настройки', tone: 'is-muted' },
];

export function AdminIntegrationsPage() {
  usePageMeta({
    title: 'Подключения',
    description: 'Центр управления интеграциями с CRM, учётом и обменом данными.',
  });

  const queryClient = useQueryClient();
  const integrationsQuery = useQuery({
    queryKey: ['admin-integrations'],
    queryFn: () => listIntegrations(),
  });

  const [wizardOpen, setWizardOpen] = useState(false);
  const [wizardProvider, setWizardProvider] = useState<IntegrationProvider | null>(null);
  const [catalogCategory, setCatalogCategory] = useState<IntegrationCatalogCategory>('ALL');
  const [actionError, setActionError] = useState<string | null>(null);
  const [testingId, setTestingId] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [pending, setPending] = useState<PendingAction | null>(null);

  const connections = integrationsQuery.data ?? [];
  const loading = integrationsQuery.isPending;
  const isFetching = integrationsQuery.isFetching;
  const loadError = integrationsQuery.error instanceof Error ? integrationsQuery.error.message : null;
  const stats = useMemo(() => summarizeConnections(connections), [connections]);

  async function refetch() {
    await queryClient.invalidateQueries({ queryKey: ['admin-integrations'] });
  }

  function openWizard(provider: IntegrationProvider | null = null) {
    setWizardProvider(provider);
    setWizardOpen(true);
  }

  async function runTest(id: string) {
    if (testingId) return;
    setTestingId(id);
    setActionError(null);
    try {
      const out = await testIntegration(id);
      await refetch();
      if (out.ok) toast.success('Проверка соединения пройдена');
      else toast.error(out.message || 'Проверка не пройдена');
    } catch (e) {
      const msg = e instanceof Error ? e.message : 'Ошибка проверки';
      setActionError(msg);
      toast.error(msg);
    } finally {
      setTestingId(null);
    }
  }

  function requestToggle(c: IntegrationConnection) {
    if (busyId) return;
    setPending({ kind: 'toggle', connection: c, enable: !c.enabled });
  }

  async function applyToggle(c: IntegrationConnection, enable: boolean) {
    setBusyId(c.id);
    setActionError(null);
    try {
      if (enable) await enableIntegration(c.id);
      else await disableIntegration(c.id);
      await refetch();
      toast.success(enable ? 'Синхронизация включена' : 'Синхронизация приостановлена');
    } catch (e) {
      setActionError(e instanceof Error ? e.message : 'Не удалось изменить состояние');
    } finally {
      setBusyId(null);
      setPending(null);
    }
  }

  function requestDelete(c: IntegrationConnection) {
    setPending({ kind: 'delete', connection: c });
  }

  async function applyDelete(c: IntegrationConnection) {
    setBusyId(c.id);
    try {
      await deleteIntegration(c.id);
      await refetch();
      toast.success('Подключение удалено');
    } catch (e) {
      setActionError(e instanceof Error ? e.message : 'Не удалось удалить');
    } finally {
      setBusyId(null);
      setPending(null);
    }
  }

  if (loading && !connections.length) return <Loader />;
  if (loadError && !connections.length) {
    return <ErrorState message={loadError} onRetry={() => void integrationsQuery.refetch()} />;
  }

  return (
    <div className="stack dashboard-page integrations-studio">
      <PageHeader
        title="Подключения"
        description="Настройте исходящую передачу заявок во внешние CRM и учётные системы."
        actions={<Button onClick={() => openWizard(null)}>Подключить систему</Button>}
      />

      {actionError ? <Alert kind="error">{actionError}</Alert> : null}

      <nav className="integrations-kpi" aria-label="Сводка подключений">
        {KPI_ITEMS.map((item) => (
          <div key={item.key} className={`integrations-kpi-card ${item.tone}`.trim()}>
            <span className="integrations-kpi-label">{item.label}</span>
            <strong className="integrations-kpi-value">{stats[item.key]}</strong>
          </div>
        ))}
      </nav>

      <section className="integrations-panel" aria-labelledby="integrations-my-heading">
        <div className="integrations-panel-head">
          <h2 id="integrations-my-heading">Мои подключения</h2>
          <Button
            type="button"
            variant="secondary"
            onClick={() => void refetch()}
            disabled={isFetching || Boolean(busyId)}
          >
            <RefreshCw size={16} aria-hidden className={isFetching ? 'integrations-spin' : ''} />
            Обновить
          </Button>
        </div>
        {connections.length ? (
          <IntegrationConnectionsTable
            connections={connections}
            testingId={testingId}
            busyId={busyId}
            onTest={(id) => void runTest(id)}
            onToggleEnabled={requestToggle}
            onDelete={requestDelete}
          />
        ) : (
          <EmptyState
            title="Нет подключённых систем"
            description="Выберите систему в каталоге ниже или нажмите «Подключить систему»."
            action={
              <Button variant="secondary" onClick={() => openWizard(null)}>
                Подключить систему
              </Button>
            }
          />
        )}
      </section>

      <IntegrationCatalog
        category={catalogCategory}
        onCategoryChange={setCatalogCategory}
        onConfigure={(provider) => openWizard(provider)}
      />

      <IntegrationConnectionWizard
        open={wizardOpen}
        initialProvider={wizardProvider}
        onClose={() => {
          setWizardOpen(false);
          setWizardProvider(null);
        }}
        onCreate={async (payload) => {
          await createIntegration(payload);
          await refetch();
          toast.success('Подключение создано. Включите синхронизацию после проверки соединения.');
        }}
      />

      {pending?.kind === 'toggle' ? (
        <ConfirmDialog
          open
          title={pending.enable ? 'Включить синхронизацию?' : 'Приостановить синхронизацию?'}
          text={
            pending.enable
              ? 'Новые заявки снова попадут в outbox для активных подключений. Уже поставленные задачи в очереди не удаляются.'
              : 'Новые задания для этого подключения создаваться не будут. Данные и очередь сохраняются; выполняющиеся задачи не отменяются автоматически.'
          }
          confirmLabel={pending.enable ? 'Включить' : 'Приостановить'}
          onCancel={() => setPending(null)}
          onConfirm={() => void applyToggle(pending.connection, pending.enable)}
        />
      ) : null}

      {pending?.kind === 'delete' ? (
        <ConfirmDialog
          open
          title="Удалить подключение?"
          text="Подключение и его учётные данные будут удалены из базы. История задач и конфликтов с этим идентификатором больше не будет доступна в интерфейсе."
          confirmLabel="Удалить"
          onCancel={() => setPending(null)}
          onConfirm={() => void applyDelete(pending.connection)}
        />
      ) : null}
    </div>
  );
}