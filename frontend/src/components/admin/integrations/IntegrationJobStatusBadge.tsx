import { INTEGRATION_JOB_STATUS_LABELS } from '../../../lib/labels';
import type { IntegrationJobStatus } from '../../../types/integration';

export function IntegrationJobStatusBadge({
  status,
  title,
}: {
  status: IntegrationJobStatus | string;
  title?: string;
}) {
  const label = INTEGRATION_JOB_STATUS_LABELS[status as IntegrationJobStatus] || status;
  const className = `integration-job-status-badge status-${String(status).toLowerCase().replace(/_/g, '-')}`;
  return (
    <span className={className} title={title}>
      {label}
    </span>
  );
}