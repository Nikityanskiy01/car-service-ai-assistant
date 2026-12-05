import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Lock, RefreshCw, Shield } from 'lucide-react';
import { listAdminFeatureFlags, patchAdminFeatureFlag } from '../../api/dashboard/featureFlags';
import type { AdminFeatureFlag } from '../../api/schemas';
import { FeatureFlagRow } from '../../components/admin/FeatureFlagRow';
import { PageHeader } from '../../components/layout/dashboard/PageHeader';
import { Button } from '../../components/ui/Button';
import { ConfirmDialog } from '../../components/ui/ConfirmDialog';
import { ErrorState } from '../../components/ui/ErrorState';
import { Loader } from '../../components/ui/Loader';
import {
  effectiveStateLabel,
  FEATURE_FLAG_GRID_AREA,
  FEATURE_FLAG_GRID_DOM_ORDER,
  flagUiMeta,
  FLAG_GROUP_LABEL,
  isFlagEditable,
} from '../../lib/featureFlagsUi';
import { usePageMeta } from '../../hooks/usePageMeta';
import { toast } from '../../lib/toast';

type PendingToggle = {
  row: AdminFeatureFlag;
  nextEnabled: boolean;
};

type StaffSecurityInfo = {
  staff2faRequired: boolean;
  source: 'env';
  envKey: string;
};

export function AdminFeatureFlagsPage() {
  usePageMeta({
    title: 'Флаги функций',
    description: 'Управление доступностью возможностей системы.',
  });

  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [items, setItems] = useState<AdminFeatureFlag[]>([]);
  const [staffSecurity, setStaffSecurity] = useState<StaffSecurityInfo | null>(null);
  const [busyKey, setBusyKey] = useState<string | null>(null);
  const [pending, setPending] = useState<PendingToggle | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setLoadError(null);
    try {
      const data = await listAdminFeatureFlags();
      setItems(data.items);
      setStaffSecurity(data.staffSecurity ?? null);
    } catch (e) {
      setLoadError(e instanceof Error ? e.message : 'Ошибка загрузки');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const stats = useMemo(() => {
    const on = items.filter((i) => i.enabled).length;
    return { total: items.length, on, off: items.length - on };
  }, [items]);

  const rowByKey = useMemo(() => new Map(items.map((row) => [row.key, row])), [items]);

  async function applyToggle(row: AdminFeatureFlag, nextEnabled: boolean) {
    if (!isFlagEditable(row)) return;
    setBusyKey(row.key);
    try {
      const view = await patchAdminFeatureFlag(row.key, nextEnabled);
      setItems((prev) => prev.map((item) => (item.key === view.key ? view : item)));
      if (view.enabled !== nextEnabled) {
        toast.error(
          'Значение сохранено в базе, но эффективное состояние по-прежнему задаётся серверной конфигурацией.',
        );
      } else {
        toast.success(`«${flagUiMeta(row.key).title}»: ${effectiveStateLabel(view.enabled)}`);
      }
    } catch (e) {
      toast.error(e instanceof Error ? e.message : 'Не удалось сохранить флаг');
    } finally {
      setBusyKey(null);
      setPending(null);
    }
  }

  function onRequestToggle(row: AdminFeatureFlag, nextEnabled: boolean) {
    if (!isFlagEditable(row) || busyKey) return;
    if (!nextEnabled && flagUiMeta(row.key).requiresConfirmToDisable) {
      setPending({ row, nextEnabled });
      return;
    }
    void applyToggle(row, nextEnabled);
  }

  if (loading && !items.length) {
    return <Loader label="Загружаем флаги функций…" />;
  }

  if (loadError && !items.length) {
    return <ErrorState message={loadError} onRetry={() => void load()} />;
  }

  const pendingMeta = pending ? flagUiMeta(pending.row.key) : null;

  return (
    <div className="stack dashboard-page feature-flags-studio">
      <PageHeader
        title="Флаги функций"
        description="Управление доступностью возможностей системы."
        actions={
          <Button type="button" variant="secondary" onClick={() => void load()} disabled={loading || Boolean(busyKey)}>
            <RefreshCw size={16} aria-hidden />
            Обновить
          </Button>
        }
      />

      {loadError ? <ErrorState message={loadError} onRetry={() => void load()} /> : null}

      {items.length ? (
        <div className="feature-flags-stats" aria-label="Сводка по функциям">
          <span>Всего: {stats.total}</span>
          <span className="feature-flags-stats-on">Включено: {stats.on}</span>
          <span>Выключено: {stats.off}</span>
        </div>
      ) : null}

      <section className="feature-flags-grid" aria-label="Флаги функций">
        <h2 id="ff-group-client" className="feature-flags-section-title" style={{ gridArea: 'client-h' }}>
          {FLAG_GROUP_LABEL.client}
        </h2>
        <h2 id="ff-group-internal" className="feature-flags-section-title" style={{ gridArea: 'internal-h' }}>
          {FLAG_GROUP_LABEL.internal}
        </h2>

        {FEATURE_FLAG_GRID_DOM_ORDER.map((key) => {
          const row = rowByKey.get(key);
          if (!row) return null;
          const area = FEATURE_FLAG_GRID_AREA[key];
          return (
            <FeatureFlagRow
              key={row.key}
              row={row}
              busy={busyKey === row.key}
              gridArea={area}
              onRequestToggle={onRequestToggle}
            />
          );
        })}
      </section>

      <section className="feature-flags-security-panel" aria-labelledby="ff-staff-security-title">
        <div className="feature-flags-security-leading">
          <span className="feature-flags-security-icon" aria-hidden>
            <Shield size={20} />
          </span>
          <div className="feature-flags-security-copy">
            <h2 id="ff-staff-security-title" className="feature-flags-security-title">
              Безопасность сотрудников
            </h2>
            <p className="feature-flags-security-text">
              Обязательная 2FA для менеджера и администратора задаётся только через{' '}
              <code>STAFF_2FA_REQUIRED</code>, не через флаги функций.
            </p>
          </div>
        </div>
        <div className="feature-flags-security-status">
          {staffSecurity ? (
            <>
              <p className="feature-flags-security-state">
                <strong>
                  {staffSecurity.staff2faRequired
                    ? '2FA обязательна для сотрудников'
                    : '2FA не принудительна (демо/стенд)'}
                </strong>
              </p>
              <p className="feature-flags-security-source">
                <Lock size={14} aria-hidden />
                Управляется сервером (<code>{staffSecurity.envKey}</code>)
              </p>
            </>
          ) : (
            <p className="feature-flags-security-state muted-text">
              Текущее состояние недоступно — обновите backend или нажмите «Обновить».
            </p>
          )}
        </div>
      </section>

      <div className="feature-flags-footer-notes">
        <p className="feature-flags-priority-note" role="note">
          <code>FEATURE_*</code> перекрывает БД; связанные env только выключают. Из кабинета включение не снимает
          серверный запрет. Сохранённые флаги применяются в течение ~15 с (кеш backend).
        </p>
        <p className="feature-flags-audit-note">
          Изменения пишутся в{' '}
          <Link to="/dashboard/admin/security/audit?action=FEATURE_FLAG_PATCH">журнал действий</Link> (
          <code>FEATURE_FLAG_PATCH</code>).
        </p>
      </div>

      <ConfirmDialog
        open={Boolean(pending)}
        title={pendingMeta ? `Отключить «${pendingMeta.title}»?` : 'Подтверждение'}
        text={
          pending && pendingMeta
            ? `${pendingMeta.consequencesOff}\n\nТекущее состояние: ${effectiveStateLabel(pending.row.enabled)} → ${effectiveStateLabel(pending.nextEnabled)}.`
            : ''
        }
        confirmLabel="Отключить"
        onCancel={() => setPending(null)}
        onConfirm={() => {
          if (pending) void applyToggle(pending.row, pending.nextEnabled);
        }}
      />
    </div>
  );
}