import { useEffect, useMemo, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import {
  disableIntegration,
  enableIntegration,
  getIntegration,
  getIntegrationCapabilities,
  listIntegrationAuditLogs,
  listIntegrationConflicts,
  listIntegrationJobs,
  patchIntegration,
  syncIntegration,
  testIntegration,
} from '../../api/integrations';
import { IntegrationProviderMark } from '../../components/admin/integrations/IntegrationProviderMark';
import { PageHeader } from '../../components/layout/dashboard/PageHeader';
import { Alert } from '../../components/ui/Alert';
import { Button } from '../../components/ui/Button';
import { Card } from '../../components/ui/Card';
import { ConfirmDialog } from '../../components/ui/ConfirmDialog';
import { ErrorState } from '../../components/ui/ErrorState';
import { FormField } from '../../components/forms/FormField';
import { Input } from '../../components/ui/Input';
import { IntegrationStatusBadge } from '../../components/ui/IntegrationStatusBadge';
import { Loader } from '../../components/ui/Loader';
import { Tabs } from '../../components/ui/Tabs';
import {
  connectionUiHint,
  formatIntegrationWhen,
  truncateError,
  wizardFieldsForProvider,
} from '../../lib/integrationsUi';
import { INTEGRATION_JOB_STATUS_LABELS, INTEGRATION_PROVIDER_LABELS } from '../../lib/labels';
import { usePageMeta } from '../../hooks/usePageMeta';
import { toast } from '../../lib/toast';
import type { IntegrationCapabilities, IntegrationConflict, IntegrationConnection, IntegrationJob } from '../../types/integration';

type TabId = 'overview' | 'settings' | 'sync' | 'history';

export function AdminIntegrationDetailPage() {
  const { connectionId = '' } = useParams();
  const [searchParams, setSearchParams] = useSearchParams();
  const tab = (searchParams.get('tab') as TabId) || 'overview';
  usePageMeta({ title: 'Подключение', description: 'Настройки и диагностика интеграции.' });

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [connection, setConnection] = useState<IntegrationConnection | null>(null);
  const [capabilities, setCapabilities] = useState<IntegrationCapabilities | null>(null);
  const [jobs, setJobs] = useState<IntegrationJob[]>([]);
  const [conflicts, setConflicts] = useState<IntegrationConflict[]>([]);
  const [audit, setAudit] = useState<Array<{ id: string; action: string; level: string; createdAt: string }>>([]);
  const [testing, setTesting] = useState(false);
  const [testMsg, setTestMsg] = useState<string | null>(null);
  const [pendingEnable, setPendingEnable] = useState<boolean | null>(null);
  const [pendingSync, setPendingSync] = useState(false);
  const [settingsDraft, setSettingsDraft] = useState({ name: '', baseUrl: '', token: '' });
  const [savingSettings, setSavingSettings] = useState(false);

  useEffect(() => {
    if (!connectionId) return;
    void load();
  }, [connectionId]);

  async function load() {
    setLoading(true);
    setError(null);
    try {
      const [conn, caps, jobsData, conflictsData, auditRows] = await Promise.all([
        getIntegration(connectionId),
        getIntegrationCapabilities(connectionId).catch(() => null),
        listIntegrationJobs(connectionId, { pageSize: 20 }).then((x) => x.items),
        listIntegrationConflicts(connectionId).catch(() => []),
        listIntegrationAuditLogs(connectionId).catch(() => []),
      ]);
      setConnection(conn);
      setCapabilities(caps);
      setJobs(jobsData);
      setConflicts(conflictsData);
      setAudit(
        auditRows.map((a) => ({
          id: a.id,
          action: a.action,
          level: a.level,
          createdAt: a.createdAt,
        })),
      );
      const cfg = conn.config || {};
      setSettingsDraft({
        name: conn.name,
        baseUrl: String(cfg.baseUrl || cfg.webhookUrl || ''),
        token: '',
      });
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Ошибка загрузки');
    } finally {
      setLoading(false);
    }
  }

  const hint = useMemo(() => (connection ? connectionUiHint(connection) : null), [connection]);

  async function runDiagnostics() {
    if (testing) return;
    setTesting(true);
    setTestMsg(null);
    try {
      const out = await testIntegration(connectionId);
      await load();
      const text = out.ok
        ? 'Проверка соединения успешна (HTTP-запрос к внешней системе).'
        : out.message || 'Проверка не пройдена';
      setTestMsg(text);
      if (out.ok) toast.success('Соединение проверено');
      else toast.error(text);
    } catch (e) {
      const msg = e instanceof Error ? e.message : 'Ошибка проверки';
      setTestMsg(msg);
      toast.error(msg);
    } finally {
      setTesting(false);
    }
  }

  async function applyEnable(enable: boolean) {
    try {
      if (enable) await enableIntegration(connectionId);
      else await disableIntegration(connectionId);
      await load();
      toast.success(enable ? 'Синхронизация включена' : 'Синхронизация приостановлена');
    } catch (e) {
      toast.error(e instanceof Error ? e.message : 'Не удалось изменить состояние');
    } finally {
      setPendingEnable(null);
    }
  }

  async function runSync() {
    setPendingSync(false);
    try {
      const out = await syncIntegration(connectionId);
      await load();
      toast.success(`Очередь: отправлено ${out.dispatched}, обработано ${out.processed}`);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : 'Ошибка синхронизации');
    }
  }

  async function saveSettings() {
    if (!connection) return;
    setSavingSettings(true);
    try {
      const config = { ...(connection.config || {}) } as Record<string, unknown>;
      if (settingsDraft.baseUrl) {
        if ('webhookUrl' in config || connection.provider === 'GENERIC_WEBHOOK') {
          config.webhookUrl = settingsDraft.baseUrl;
        } else {
          config.baseUrl = settingsDraft.baseUrl;
        }
      }
      await patchIntegration(connectionId, {
        name: settingsDraft.name.trim() || connection.name,
        config,
        credentials: settingsDraft.token.trim() ? { token: settingsDraft.token.trim() } : undefined,
      });
      setSettingsDraft((d) => ({ ...d, token: '' }));
      await load();
      toast.success('Настройки сохранены');
    } catch (e) {
      toast.error(e instanceof Error ? e.message : 'Не удалось сохранить');
    } finally {
      setSavingSettings(false);
    }
  }

  if (loading) return <Loader />;
  if (error || !connection) {
    return <ErrorState message={error || 'Подключение не найдено'} onRetry={() => void load()} />;
  }

  const tabItems = [
    { id: 'overview', label: 'Обзор' },
    { id: 'settings', label: 'Настройки' },
    { id: 'sync', label: 'Синхронизация' },
    ...(audit.length ? [{ id: 'history', label: 'История' }] : []),
  ];

  return (
    <div className="stack dashboard-page integrations-detail-studio">
      <PageHeader
        title={connection.name}
        description={INTEGRATION_PROVIDER_LABELS[connection.provider]}
        actions={
          <div className="row gap-sm">
            <Button variant="ghost" onClick={() => void runDiagnostics()} disabled={testing}>
              {testing ? 'Проверка…' : 'Проверить соединение'}
            </Button>
            <Button
              variant="ghost"
              onClick={() => setPendingEnable(!connection.enabled)}
            >
              {connection.enabled ? 'Приостановить' : 'Включить'}
            </Button>
          </div>
        }
      />

      <div className="integrations-detail-summary">
        <IntegrationProviderMark provider={connection.provider} />
        <span className="integrations-detail-status-badge" title={hint?.secondary || undefined}>
          <IntegrationStatusBadge status={connection.status} />
        </span>
      </div>

      {testMsg ? <pre className="integrations-detail-test">{testMsg}</pre> : null}

      <Tabs
        value={tab}
        onChange={(id) => setSearchParams({ tab: id })}
        items={tabItems}
      />

      {tab === 'overview' && (
        <Card>
          <dl className="integrations-detail-meta">
            <div>
              <dt>Последняя синхронизация</dt>
              <dd>{formatIntegrationWhen(connection.lastSyncAt)}</dd>
            </div>
            <div>
              <dt>Последняя ошибка</dt>
              <dd title={connection.lastErrorMessage || undefined}>
                {truncateError(connection.lastErrorMessage)}
              </dd>
            </div>
            <div>
              <dt>Режим</dt>
              <dd>{connection.mode}</dd>
            </div>
            {connection.versionLabel ? (
              <div>
                <dt>Версия</dt>
                <dd>{connection.versionLabel}</dd>
              </div>
            ) : null}
          </dl>
          <div className="row gap-sm" style={{ marginTop: 12 }}>
            <Link to={`/dashboard/admin/integrations/jobs?connectionId=${connection.id}`}>
              <Button variant="ghost">Очередь синхронизации</Button>
            </Link>
            {conflicts.length > 0 ? (
              <Link to={`/dashboard/admin/integrations/conflicts?connectionId=${connection.id}`}>
                <Button variant="ghost">Конфликты ({conflicts.length})</Button>
              </Link>
            ) : null}
          </div>
        </Card>
      )}

      {tab === 'settings' && (
        <Card className="stack">
          <FormField label="Название подключения" htmlFor="conn-name">
            <Input
              id="conn-name"
              value={settingsDraft.name}
              onChange={(e) => setSettingsDraft((d) => ({ ...d, name: e.target.value }))}
            />
          </FormField>
          <FormField
            label="URL подключения"
            hint="Параметры без секретов из сохранённой конфигурации"
            htmlFor="conn-url"
          >
            <Input
              id="conn-url"
              value={settingsDraft.baseUrl}
              onChange={(e) => setSettingsDraft((d) => ({ ...d, baseUrl: e.target.value }))}
            />
          </FormField>
          <FormField
            label="Новый токен или пароль"
            hint="Оставьте пустым, чтобы не менять. После сохранения значение не показывается."
            htmlFor="conn-token"
          >
            <Input
              id="conn-token"
              type="password"
              autoComplete="new-password"
              value={settingsDraft.token}
              onChange={(e) => setSettingsDraft((d) => ({ ...d, token: e.target.value }))}
            />
          </FormField>
          {connection.credentials?.length ? (
            <ul className="integrations-config-dl">
              {connection.credentials.map((c) => (
                <li key={c.key}>
                  {c.key}: <code>{c.maskedValue}</code>
                </li>
              ))}
            </ul>
          ) : null}
          <Button onClick={() => void saveSettings()} disabled={savingSettings}>
            {savingSettings ? 'Сохранение…' : 'Сохранить'}
          </Button>
        </Card>
      )}

      {tab === 'sync' && (
        <Card className="stack">
          {capabilities ? (
            <ul className="integrations-cap-grid">
              {Object.entries(capabilities).map(([key, value]) => (
                <li key={key}>
                  <span>{key}</span>
                  <strong>{value ? 'Да' : 'Нет'}</strong>
                </li>
              ))}
            </ul>
          ) : (
            <p className="muted">Возможности заданы при создании подключения.</p>
          )}
          <Alert kind="info">
            Обмен инициируется через outbox при создании заявок и вручную через обработку очереди. Входящие webhooks
            принимаются на публичный endpoint.
          </Alert>
          <p className="muted">
            Поля мастера для провайдера:{' '}
            {wizardFieldsForProvider(connection.provider)
              .map((f) => f.label)
              .join(', ')}
          </p>
          <Button variant="secondary" onClick={() => setPendingSync(true)}>
            Обработать очередь для этого подключения
          </Button>
          <div>
            <h3>Последние задачи</h3>
            <ul className="simple-list">
              {jobs.length ? (
                jobs.map((job) => (
                  <li key={job.id}>
                    <span>{INTEGRATION_JOB_STATUS_LABELS[job.status] || job.status}</span>
                    <span>{job.entityType}</span>
                    {job.lastErrorMessage ? (
                      <span className="integrations-error-snippet" title={job.lastErrorMessage}>
                        {truncateError(job.lastErrorMessage)}
                      </span>
                    ) : null}
                  </li>
                ))
              ) : (
                <li className="muted">Задач пока нет</li>
              )}
            </ul>
          </div>
          {conflicts.length > 0 ? (
            <table className="table">
              <thead>
                <tr>
                  <th>Поле</th>
                  <th>Локально</th>
                  <th>Внешняя система</th>
                </tr>
              </thead>
              <tbody>
                {conflicts.map((c) => (
                  <tr key={c.id}>
                    <td>{c.fieldName}</td>
                    <td>{c.localValue || '—'}</td>
                    <td>{c.externalValue || '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          ) : null}
        </Card>
      )}

      {tab === 'history' && audit.length > 0 ? (
        <Card>
          <ul className="integrations-audit-list">
            {audit.map((row) => (
              <li key={row.id}>
                <time dateTime={row.createdAt}>{formatIntegrationWhen(row.createdAt)}</time>
                <span>{row.action}</span>
                <span className="muted">{row.level}</span>
              </li>
            ))}
          </ul>
        </Card>
      ) : null}

      {pendingEnable !== null ? (
        <ConfirmDialog
          open
          title={pendingEnable ? 'Включить синхронизацию?' : 'Приостановить синхронизацию?'}
          text={
            pendingEnable
              ? 'Статус подключения станет CONNECTED без автоматической проверки API. Рекомендуется сначала выполнить проверку соединения.'
              : 'Новые задания для подключения создаваться не будут; существующая очередь сохранится.'
          }
          confirmLabel={pendingEnable ? 'Включить' : 'Приостановить'}
          onCancel={() => setPendingEnable(null)}
          onConfirm={() => void applyEnable(pendingEnable)}
        />
      ) : null}

      {pendingSync ? (
        <ConfirmDialog
          open
          title="Обработать очередь?"
          text="Будут отправлены pending-события outbox и выполнены задачи для этого подключения, включая реальные HTTP-вызовы, если настроены рабочие URL. На демо-стенде используйте только отключённые фикстуры."
          confirmLabel="Запустить"
          onCancel={() => setPendingSync(false)}
          onConfirm={() => void runSync()}
        />
      ) : null}
    </div>
  );
}