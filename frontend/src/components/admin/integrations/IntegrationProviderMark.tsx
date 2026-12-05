import { catalogEntry } from '../../../lib/integrationsUi';
import type { IntegrationProvider } from '../../../types/integration';

export function IntegrationProviderMark({
  provider,
  size = 'md',
}: {
  provider: IntegrationProvider;
  size?: 'sm' | 'md' | 'lg';
}) {
  const entry = catalogEntry(provider);
  const cls = `integrations-provider-mark integrations-provider-mark--${entry.readiness} integrations-provider-mark--${size}`;
  return (
    <span className={cls} aria-hidden title={provider}>
      {entry.shortMark}
    </span>
  );
}