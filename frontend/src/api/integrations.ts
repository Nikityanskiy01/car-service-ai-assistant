import { api } from './client';
import type {
  ConnectionTestResult,
  IntegrationCapabilities,
  IntegrationConflict,
  IntegrationConflictDetail,
  IntegrationConflictsListResponse,
  IntegrationConflictsQuery,
  IntegrationConnection,
  IntegrationJob,
  IntegrationJobDetail,
  IntegrationJobsListResponse,
  IntegrationProvider,
  RequestIntegrationStatus,
} from '../types/integration';

export function listIntegrations(status?: string) {
  const qs = status ? `?status=${encodeURIComponent(status)}` : '';
  return api<IntegrationConnection[]>(`/admin/integrations${qs}`);
}

export function getIntegration(id: string) {
  return api<IntegrationConnection>(`/admin/integrations/${id}`);
}

export function createIntegration(body: {
  name: string;
  provider: IntegrationProvider;
  versionLabel?: string;
  mode?: string;
  config?: Record<string, unknown>;
  credentials?: Record<string, string>;
}) {
  return api<IntegrationConnection>('/admin/integrations', { method: 'POST', body });
}

export function patchIntegration(
  id: string,
  body: Partial<{
    name: string;
    versionLabel: string | null;
    mode: string;
    config: Record<string, unknown>;
    credentials: Record<string, string>;
  }>,
) {
  return api<IntegrationConnection>(`/admin/integrations/${id}`, { method: 'PATCH', body });
}

export function deleteIntegration(id: string) {
  return api<void>(`/admin/integrations/${id}`, { method: 'DELETE' });
}

export function testIntegration(id: string) {
  return api<ConnectionTestResult>(`/admin/integrations/${id}/test`, { method: 'POST', body: {} });
}

export function enableIntegration(id: string) {
  return api<IntegrationConnection>(`/admin/integrations/${id}/enable`, { method: 'POST', body: {} });
}

export function disableIntegration(id: string) {
  return api<IntegrationConnection>(`/admin/integrations/${id}/disable`, { method: 'POST', body: {} });
}

export function syncIntegration(id: string) {
  return api<{ dispatched: number; processed: number }>(`/admin/integrations/${id}/sync`, {
    method: 'POST',
    body: {},
  });
}

export function getIntegrationCapabilities(id: string) {
  return api<IntegrationCapabilities>(`/admin/integrations/${id}/capabilities`);
}

export type IntegrationJobsQuery = {
  status?: string;
  entityType?: string;
  eventType?: string;
  q?: string;
  createdFrom?: string;
  createdTo?: string;
  page?: number;
  pageSize?: number;
  connectionId?: string;
};

function jobsQueryString(params?: IntegrationJobsQuery) {
  const search = new URLSearchParams();
  if (params?.status) search.set('status', params.status);
  if (params?.entityType) search.set('entityType', params.entityType);
  if (params?.eventType) search.set('eventType', params.eventType);
  if (params?.q) search.set('q', params.q);
  if (params?.createdFrom) search.set('createdFrom', params.createdFrom);
  if (params?.createdTo) search.set('createdTo', params.createdTo);
  if (params?.page) search.set('page', String(params.page));
  if (params?.pageSize) search.set('pageSize', String(params.pageSize));
  if (params?.connectionId) search.set('connectionId', params.connectionId);
  const qs = search.toString();
  return qs ? `?${qs}` : '';
}

export function listAllIntegrationJobs(params?: IntegrationJobsQuery) {
  return api<IntegrationJobsListResponse>(`/admin/integration-jobs${jobsQueryString(params)}`);
}

export function getIntegrationJob(jobId: string) {
  return api<IntegrationJobDetail>(`/admin/integration-jobs/${jobId}`);
}

export function listIntegrationJobs(id: string, params?: Omit<IntegrationJobsQuery, 'connectionId'>) {
  return api<IntegrationJobsListResponse>(`/admin/integrations/${id}/jobs${jobsQueryString(params)}`);
}

export function listIntegrationConflicts(id: string) {
  return api<IntegrationConflict[]>(`/admin/integrations/${id}/conflicts`);
}

export type IntegrationAuditEvent = {
  id: string;
  connectionId: string | null;
  level: string;
  action: string;
  entityType: string | null;
  entityId: string | null;
  payloadJson: unknown;
  createdAt: string;
};

export function listIntegrationAuditLogs(id: string) {
  return api<IntegrationAuditEvent[]>(`/admin/integrations/${id}/logs`).then((rows) =>
    rows.map((r) => ({
      ...r,
      createdAt: typeof r.createdAt === 'string' ? r.createdAt : new Date(r.createdAt as string).toISOString(),
    })),
  );
}

function conflictsQueryString(params?: IntegrationConflictsQuery) {
  const search = new URLSearchParams();
  if (params?.bucket) search.set('bucket', params.bucket);
  if (params?.status) search.set('status', params.status);
  if (params?.entityType) search.set('entityType', params.entityType);
  if (params?.field) search.set('field', params.field);
  if (params?.q) search.set('q', params.q);
  if (params?.createdFrom) search.set('createdFrom', params.createdFrom);
  if (params?.createdTo) search.set('createdTo', params.createdTo);
  if (params?.page) search.set('page', String(params.page));
  if (params?.pageSize) search.set('pageSize', String(params.pageSize));
  if (params?.connectionId) search.set('connectionId', params.connectionId);
  const qs = search.toString();
  return qs ? `?${qs}` : '';
}

export function listAllIntegrationConflicts(params?: IntegrationConflictsQuery) {
  return api<IntegrationConflictsListResponse>(`/admin/integration-conflicts${conflictsQueryString(params)}`);
}

export function getIntegrationConflict(conflictId: string) {
  return api<IntegrationConflictDetail>(`/admin/integration-conflicts/${conflictId}`);
}

export function retryIntegrationJob(jobId: string) {
  return api<IntegrationJobDetail>(`/admin/integration-jobs/${jobId}/retry`, { method: 'POST', body: {} });
}

export function cancelIntegrationJob(jobId: string) {
  return api<void>(`/admin/integration-jobs/${jobId}/cancel`, { method: 'POST', body: {} });
}

export function resolveIntegrationConflict(
  conflictId: string,
  resolution: 'KEEP_LOCAL' | 'ACCEPT_EXTERNAL' | 'MERGE' | 'POSTPONE',
  note?: string,
) {
  return api(`/admin/integration-conflicts/${conflictId}/resolve`, {
    method: 'POST',
    body: { resolution, note },
  });
}

export function listManagerIntegrations() {
  return api<Array<Pick<IntegrationConnection, 'id' | 'name' | 'provider' | 'status' | 'enabled' | 'capabilities'>>>(
    '/manager/integrations',
  );
}

export function getRequestIntegrations(requestId: string) {
  return api<RequestIntegrationStatus>(`/manager/requests/${requestId}/integrations`);
}

export function exportRequestToCrm(requestId: string, connectionId: string) {
  return api<RequestIntegrationStatus>(`/manager/requests/${requestId}/export`, {
    method: 'POST',
    body: { connectionId },
  });
}

export function retryRequestIntegration(requestId: string, connectionId: string) {
  return api<RequestIntegrationStatus>(`/manager/requests/${requestId}/integrations/${connectionId}/retry`, {
    method: 'POST',
    body: {},
  });
}
