import { useEffect, useState } from 'react';
import { listAdminFeatureFlags, patchAdminFeatureFlag } from '../../api/dashboard/featureFlags';
import type { AdminFeatureFlag } from '../../api/schemas';
import { PageHeader } from '../../components/layout/dashboard/PageHeader';
import { Alert } from '../../components/ui/Alert';
import { Button } from '../../components/ui/Button';
import { Card } from '../../components/ui/Card';
import { DataTable } from '../../components/ui/DataTable';
import { ErrorState } from '../../components/ui/ErrorState';
import { Loader } from '../../components/ui/Loader';
import { useToast } from '../../components/ui/toastContext';
import { usePageMeta } from '../../hooks/usePageMeta';

type FlagRow = AdminFeatureFlag;

const SOURCE_LABEL: Record<FlagRow['source'], string> = {
  env: 'переменная окружения',
  db: 'база',
  default: 'значение по умолчанию',
};

export function AdminFeatureFlagsPage() {
  usePageMeta({ title: 'Флаги функций', description: 'Включение публичных сценариев без пересборки.' });
  const { success, error: toastError } = useToast();
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [items, setItems] = useState<FlagRow[]>([]);
  const [busyKey, setBusyKey] = useState<string | null>(null);

  async function load() {
    setLoading(true);
    setLoadError(null);
    try {
      const data = await listAdminFeatureFlags();
      setItems(data.items);
    } catch (e) {
      setLoadError(e instanceof Error ? e.message : 'Ошибка загрузки');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void load();
  }, []);

  async function toggle(row: FlagRow) {
    if (row.envOverride !== null) return;
    setBusyKey(row.key);
    try {
      const next = await patchAdminFeatureFlag(row.key, !row.dbEnabled);
      setItems((prev) => prev.map((item) => (item.key === next.key ? next : item)));
      success(next.dbEnabled ? 'Флаг включён' : 'Флаг выключен');
    } catch (e) {
      toastError(e instanceof Error ? e.message : 'Не удалось сохранить флаг');
    } finally {
      setBusyKey(null);
    }
  }

  if (loading && !items.length) return <Loader label="Загружаем флаги…" />;
  if (loadError && !items.length) return <ErrorState message={loadError} onRetry={() => void load()} />;

  return (
    <div className="stack dashboard-page">
      <PageHeader
        title="Флаги функций"
        description="Продуктовые переключатели. 2FA сотрудников задаётся только через STAFF_2FA_REQUIRED."
        actions={
          <Button variant="ghost" onClick={() => void load()}>
            Обновить
          </Button>
        }
      />

      <Alert kind="info">
        Переменная FEATURE_* перекрывает базу. Mapped env вроде LLM_ENABLED=false только выключает флаг.
      </Alert>

      <Card>
        <DataTable
          columns={[
            { key: 'name', label: 'Флаг' },
            { key: 'state', label: 'Сейчас' },
            { key: 'source', label: 'Источник' },
            { key: 'action', label: '' },
          ]}
          rows={items.map((row) => ({
            name: (
              <div>
                <strong>{row.key}</strong>
                <p className="muted-text">{row.description}</p>
              </div>
            ),
            state: row.enabled ? 'Вкл' : 'Выкл',
            source: SOURCE_LABEL[row.source],
            action: (
              <Button
                variant="ghost"
                disabled={busyKey === row.key || row.envOverride !== null}
                onClick={() => void toggle(row)}
                aria-pressed={row.dbEnabled}
              >
                {row.envOverride !== null ? 'Задано в env' : row.dbEnabled ? 'Выключить' : 'Включить'}
              </Button>
            ),
          }))}
        />
      </Card>
    </div>
  );
}
