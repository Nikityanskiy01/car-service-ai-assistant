import { INTEGRATION_CONFLICT_STATUS_LABELS } from '../../../lib/labels';
import type { IntegrationConflictStatus } from '../../../types/integration';

export function IntegrationConflictStatusBadge({
  status,
  title,
}: {
  status: IntegrationConflictStatus | string;
  title?: string;
}) {
  const label = INTEGRATION_CONFLICT_STATUS_LABELS[status] || status;
  const className = `integration-conflict-status-badge status-${String(status).toLowerCase().replace(/_/g, '-')}`;
  return (
    <span className={className} title={title || status}>
      {label}
    </span>
  );
}