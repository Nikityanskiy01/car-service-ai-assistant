import { Link, useNavigate } from 'react-router-dom';
import { ChevronRight, MoreHorizontal } from 'lucide-react';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '../../console/ui/dropdown-menu';
import { Button } from '../../ui/Button';
import { IntegrationStatusBadge } from '../../ui/IntegrationStatusBadge';
import { INTEGRATION_PROVIDER_LABELS } from '../../../lib/labels';
import {
  connectionUiHint,
  formatIntegrationWhen,
  integrationConnectionModeLabel,
} from '../../../lib/integrationsUi';
import type { IntegrationConnection } from '../../../types/integration';
import { IntegrationErrorCell } from './IntegrationErrorCell';
import { IntegrationProviderMark } from './IntegrationProviderMark';

type Props = {
  connections: IntegrationConnection[];
  testingId: string | null;
  busyId: string | null;
  onTest: (id: string) => void;
  onToggleEnabled: (c: IntegrationConnection) => void;
  onDelete: (c: IntegrationConnection) => void;
};

export function IntegrationConnectionsTable({
  connections,
  testingId,
  busyId,
  onTest,
  onToggleEnabled,
  onDelete,
}: Props) {
  const navigate = useNavigate();

  return (
    <div className="table-wrap integrations-connections-table-wrap">
      <table className="table integrations-connections-table">
        <colgroup>
          <col className="integrations-col-connection" />
          <col className="integrations-col-status" />
          <col className="integrations-col-sync" />
          <col className="integrations-col-error" />
          <col className="integrations-col-actions" />
        </colgroup>
        <thead>
          <tr>
            <th scope="col">Подключение</th>
            <th scope="col">Состояние</th>
            <th scope="col">Последняя синхронизация</th>
            <th scope="col">Последняя ошибка</th>
            <th scope="col">
              <span className="sr-only">Действия</span>
            </th>
          </tr>
        </thead>
        <tbody>
          {connections.map((c) => {
            const hint = connectionUiHint(c);
            const detailPath = `/dashboard/admin/integrations/${c.id}`;
            const isBusy = busyId === c.id || testingId === c.id;
            const statusTitle = hint.secondary || undefined;
            return (
              <tr
                key={c.id}
                className="integrations-connection-row"
                tabIndex={0}
                onClick={(e) => {
                  if ((e.target as HTMLElement).closest('[data-row-action]')) return;
                  navigate(detailPath);
                }}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && !(e.target as HTMLElement).closest('[data-row-action]')) {
                    navigate(detailPath);
                  }
                }}
              >
                <td>
                  <div className="integrations-connection-cell">
                    <IntegrationProviderMark provider={c.provider} size="sm" />
                    <div className="integrations-connection-copy">
                      <Link
                        to={detailPath}
                        className="integrations-connection-name"
                        data-row-action
                        onClick={(e) => e.stopPropagation()}
                      >
                        {c.name}
                      </Link>
                      <span className="integrations-connection-meta muted">
                        {INTEGRATION_PROVIDER_LABELS[c.provider]}
                        <span aria-hidden> · </span>
                        {integrationConnectionModeLabel(c.mode)}
                      </span>
                    </div>
                  </div>
                </td>
                <td>
                  <span className="integrations-status-wrap" title={statusTitle}>
                    <IntegrationStatusBadge status={c.status} />
                  </span>
                </td>
                <td className="integrations-sync-cell">{formatIntegrationWhen(c.lastSyncAt)}</td>
                <td>
                  <IntegrationErrorCell message={c.lastErrorMessage} />
                </td>
                <td data-row-action>
                  <div className="integrations-row-actions">
                    <Link
                      to={detailPath}
                      className="integrations-row-open"
                      aria-label={`Открыть: ${c.name}`}
                    >
                      <ChevronRight size={18} aria-hidden />
                    </Link>
                    <DropdownMenu>
                      <DropdownMenuTrigger asChild>
                        <Button
                          type="button"
                          variant="ghost"
                          className="integrations-row-menu-btn"
                          aria-label={`Действия: ${c.name}`}
                          disabled={isBusy}
                        >
                          <MoreHorizontal size={18} aria-hidden />
                        </Button>
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align="end">
                        <DropdownMenuItem
                          onSelect={() => onTest(c.id)}
                          disabled={testingId === c.id}
                        >
                          {testingId === c.id ? 'Проверка…' : 'Проверить соединение'}
                        </DropdownMenuItem>
                        <DropdownMenuItem onSelect={() => onToggleEnabled(c)} disabled={busyId === c.id}>
                          {c.enabled ? 'Приостановить синхронизацию' : 'Включить синхронизацию'}
                        </DropdownMenuItem>
                        <DropdownMenuItem asChild>
                          <Link to={`${detailPath}?tab=settings`}>Настройки</Link>
                        </DropdownMenuItem>
                        <DropdownMenuSeparator />
                        <DropdownMenuItem
                          className="text-destructive focus:text-destructive"
                          onSelect={() => onDelete(c)}
                        >
                          Удалить подключение
                        </DropdownMenuItem>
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