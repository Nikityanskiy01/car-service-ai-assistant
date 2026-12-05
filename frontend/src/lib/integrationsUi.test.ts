import { describe, expect, it } from 'vitest';
import {
  connectionSummaryBucket,
  filterCatalogByCategory,
  INTEGRATION_PROVIDER_CATALOG,
  summarizeConnections,
} from './integrationsUi';
import type { IntegrationConnection } from '../types/integration';

function conn(partial: Partial<IntegrationConnection>): IntegrationConnection {
  return {
    id: '1',
    tenantId: 'default',
    name: 'Test',
    provider: 'GENERIC_REST',
    versionLabel: null,
    mode: 'api',
    status: 'CONNECTED',
    enabled: true,
    capabilities: null,
    config: null,
    lastSyncAt: null,
    lastErrorCode: null,
    lastErrorMessage: null,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
    credentials: [],
    ...partial,
  };
}

describe('integrationsUi catalog', () => {
  it('lists 12 providers', () => {
    expect(INTEGRATION_PROVIDER_CATALOG).toHaveLength(12);
  });

  it('filters CRM', () => {
    const crm = filterCatalogByCategory('CRM').map((x) => x.provider);
    expect(crm).toEqual(expect.arrayContaining(['BITRIX24', 'AMOCRM', 'MEGAPLAN']));
  });
});

describe('connectionSummaryBucket', () => {
  it('does not double-count setup vs paused', () => {
    const connections = [
      conn({ status: 'REQUIRES_SETUP', enabled: false }),
      conn({ status: 'PAUSED', enabled: false }),
      conn({ status: 'CONNECTED', enabled: true, lastSyncAt: new Date().toISOString() }),
      conn({ status: 'AUTH_ERROR', enabled: true }),
    ];
    const s = summarizeConnections(connections);
    expect(s.total).toBe(4);
    expect(s.setup + s.paused + s.working + s.attention).toBe(4);
  });

  it('requires lastSyncAt for working', () => {
    expect(connectionSummaryBucket(conn({ status: 'CONNECTED', enabled: true }))).toBe('attention');
    expect(
      connectionSummaryBucket(
        conn({ status: 'CONNECTED', enabled: true, lastSyncAt: '2026-01-01T00:00:00.000Z' }),
      ),
    ).toBe('working');
  });
});