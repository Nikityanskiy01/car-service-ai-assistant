export type IntegrationProvider =
  | 'ONE_C'
  | 'AUTODEALER_DESKTOP'
  | 'AUTODEALER_WEB'
  | 'AUTODEALER_ONLINE'
  | 'BITRIX24'
  | 'AMOCRM'
  | 'YCLIENTS'
  | 'MOYSKLAD'
  | 'MEGAPLAN'
  | 'GENERIC_REST'
  | 'GENERIC_WEBHOOK'
  | 'FILE_EXCHANGE';

export type IntegrationConnectionStatus =
  | 'NOT_CONFIGURED'
  | 'REQUIRES_SETUP'
  | 'TESTING'
  | 'CONNECTED'
  | 'LIMITED'
  | 'AUTH_ERROR'
  | 'UNAVAILABLE'
  | 'PAUSED';

export type IntegrationJobStatus =
  | 'PENDING'
  | 'PROCESSING'
  | 'SUCCEEDED'
  | 'RETRYING'
  | 'FAILED'
  | 'DEAD_LETTER'
  | 'CANCELLED';

export type IntegrationCapabilities = {
  pushCustomers: boolean;
  pullCustomers: boolean;
  pushVehicles: boolean;
  pullVehicles: boolean;
  pushRequests: boolean;
  pullRequests: boolean;
  pushBookings: boolean;
  pullBookings: boolean;
  pushConsultations: boolean;
  pullStatuses: boolean;
  webhooks: boolean;
  polling: boolean;
  fileExport: boolean;
  fileImport: boolean;
  bidirectionalSync: boolean;
};

export type IntegrationConnection = {
  id: string;
  tenantId: string;
  name: string;
  provider: IntegrationProvider;
  versionLabel: string | null;
  mode: string;
  status: IntegrationConnectionStatus;
  enabled: boolean;
  capabilities: IntegrationCapabilities | null;
  config: Record<string, unknown> | null;
  lastSyncAt: string | null;
  lastErrorCode: string | null;
  lastErrorMessage: string | null;
  createdAt: string;
  updatedAt: string;
  credentials: Array<{ key: string; maskedValue: string }>;
};

export type IntegrationAttempt = {
  id: string;
  startedAt: string;
  completedAt: string | null;
  success: boolean;
  errorCode: string | null;
  errorMessage: string | null;
  httpStatus: number | null;
  durationMs: number | null;
};

export type IntegrationJob = {
  id: string;
  connectionId: string;
  connectionName?: string | null;
  eventType: string;
  entityType: string;
  entityId: string;
  idempotencyKey: string;
  status: IntegrationJobStatus;
  attemptCount: number;
  nextAttemptAt: string | null;
  lastErrorCode: string | null;
  lastErrorMessage: string | null;
  createdAt: string;
  updatedAt: string;
  attempts?: IntegrationAttempt[];
};

export type IntegrationJobDetail = IntegrationJob & {
  connectionProvider?: string | null;
  externalEntityId?: string | null;
  externalUrl?: string | null;
  attempts: IntegrationAttempt[];
};

export type IntegrationJobsListResponse = {
  items: IntegrationJob[];
  total: number;
  page: number;
  pageSize: number;
  summary: {
    total: number;
    byStatus: Record<IntegrationJobStatus, number>;
  };
};

export type IntegrationConflictStatus =
  | 'OPEN'
  | 'POSTPONED'
  | 'RESOLVED_LOCAL'
  | 'RESOLVED_EXTERNAL'
  | 'RESOLVED_MERGED';

export type IntegrationConflict = {
  id: string;
  connectionId: string;
  connectionName?: string | null;
  entityType: string;
  entityId: string;
  externalEntityId?: string | null;
  fieldName: string;
  localValue: string | null;
  externalValue: string | null;
  status: IntegrationConflictStatus;
  resolutionNote?: string | null;
  resolvedAt?: string | null;
  createdAt: string;
  updatedAt?: string;
};

export type IntegrationConflictDetail = IntegrationConflict & {
  connectionProvider?: string | null;
};

export type IntegrationConflictsListResponse = {
  items: IntegrationConflict[];
  total: number;
  page: number;
  pageSize: number;
  summary: {
    total: number;
    byStatus: Record<IntegrationConflictStatus, number>;
    connectionsWithOpen: number;
  };
};

export type IntegrationConflictsQuery = {
  connectionId?: string;
  bucket?: 'open' | 'postponed' | 'resolved' | 'all';
  status?: IntegrationConflictStatus;
  entityType?: string;
  field?: string;
  q?: string;
  createdFrom?: string;
  createdTo?: string;
  page?: number;
  pageSize?: number;
};

export type RequestIntegrationStatus = {
  links: Array<{
    connectionId: string;
    connectionName: string;
    provider: IntegrationProvider;
    externalEntityId: string;
    externalUrl: string | null;
    synchronizedAt: string;
  }>;
  jobs: IntegrationJob[];
};

export type ConnectionTestResult = {
  ok: boolean;
  steps: Array<{ name: string; ok: boolean; message?: string }>;
  message?: string;
};
