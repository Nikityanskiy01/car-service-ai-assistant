import { api } from '../api/client';
import { publicFeatureFlagsSchema } from '../api/schemas';
import { useAsyncState } from './useAsyncState';

const FALLBACK_FLAGS = { flags: { consult_public: true, booking_public: true } };

export function usePublicFeatureFlags() {
  return useAsyncState(() =>
    api('/content/feature-flags', { schema: publicFeatureFlagsSchema }).catch(() => FALLBACK_FLAGS),
  );
}

export function isPublicFlagOn(
  flags: { consult_public?: boolean; booking_public?: boolean } | undefined,
  key: 'consult_public' | 'booking_public',
): boolean {
  if (!flags) return true;
  return flags[key] !== false;
}
