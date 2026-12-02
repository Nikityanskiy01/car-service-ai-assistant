import { api } from '../client';
import { adminFeatureFlagListSchema, adminFeatureFlagSchema } from '../schemas';

export function listAdminFeatureFlags() {
  return api('/admin/feature-flags', { schema: adminFeatureFlagListSchema });
}

export function patchAdminFeatureFlag(key: string, enabled: boolean) {
  return api(`/admin/feature-flags/${encodeURIComponent(key)}`, {
    method: 'PATCH',
    body: { enabled },
    schema: adminFeatureFlagSchema,
  });
}
