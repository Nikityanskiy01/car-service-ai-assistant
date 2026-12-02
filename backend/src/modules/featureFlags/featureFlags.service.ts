import prisma from '../../lib/prisma.js';
import { logger } from '../../lib/logger.js';
import {
  FEATURE_FLAG_KEYS,
  FEATURE_FLAG_REGISTRY,
  isFeatureFlagKey,
  readEnvOverride,
  resolveFeatureEnabled,
  type FeatureFlagKey,
} from './featureFlags.registry.js';

export type FeatureFlagView = {
  key: FeatureFlagKey;
  enabled: boolean;
  dbEnabled: boolean;
  envOverride: boolean | null;
  source: 'env' | 'db' | 'default';
  description: string;
  clientVisible: boolean;
};

type CacheState = {
  at: number;
  resolved: Map<FeatureFlagKey, boolean>;
  views: FeatureFlagView[];
};

const CACHE_TTL_MS = 15_000;
let cache: CacheState | null = null;
let inflight: Promise<CacheState> | null = null;

export function resetFeatureFlagsCache() {
  cache = null;
  inflight = null;
}

function emptyViewsFromEnv(): FeatureFlagView[] {
  return FEATURE_FLAG_KEYS.map((key) => {
    const meta = FEATURE_FLAG_REGISTRY[key];
    const envOverride = readEnvOverride(meta.envKeys);
    const enabled = resolveFeatureEnabled({
      envOverride,
      dbEnabled: undefined,
      defaultEnabled: meta.defaultEnabled,
    });
    return {
      key,
      enabled,
      dbEnabled: meta.defaultEnabled,
      envOverride: envOverride ?? null,
      source: envOverride !== undefined ? 'env' : 'default',
      description: meta.description,
      clientVisible: meta.clientVisible,
    };
  });
}

async function loadCache(): Promise<CacheState> {
  await prisma.featureFlag.createMany({
    data: FEATURE_FLAG_KEYS.map((key) => ({
      key,
      enabled: FEATURE_FLAG_REGISTRY[key].defaultEnabled,
      description: FEATURE_FLAG_REGISTRY[key].description,
    })),
    skipDuplicates: true,
  });

  const rows = await prisma.featureFlag.findMany();
  const byKey = new Map(rows.map((row) => [row.key, row]));
  const resolved = new Map<FeatureFlagKey, boolean>();
  const views: FeatureFlagView[] = FEATURE_FLAG_KEYS.map((key) => {
    const meta = FEATURE_FLAG_REGISTRY[key];
    const row = byKey.get(key);
    const envOverride = readEnvOverride(meta.envKeys);
    const dbEnabled = row?.enabled ?? meta.defaultEnabled;
    const enabled = resolveFeatureEnabled({
      envOverride,
      dbEnabled,
      defaultEnabled: meta.defaultEnabled,
    });
    resolved.set(key, enabled);
    let source: FeatureFlagView['source'] = 'default';
    if (envOverride !== undefined) source = 'env';
    else if (row) source = 'db';
    return {
      key,
      enabled,
      dbEnabled,
      envOverride: envOverride ?? null,
      source,
      description: meta.description,
      clientVisible: meta.clientVisible,
    };
  });

  return { at: Date.now(), resolved, views };
}

async function ensureCache(force = false): Promise<CacheState> {
  if (!force && cache && Date.now() - cache.at < CACHE_TTL_MS) return cache;
  if (!inflight) {
    inflight = loadCache()
      .then((next) => {
        cache = next;
        return next;
      })
      .catch((err) => {
        logger.warn({ err }, 'feature flags: failed to load from db');
        const views = emptyViewsFromEnv();
        const resolved = new Map(views.map((view) => [view.key, view.enabled]));
        const fallback: CacheState = { at: Date.now(), resolved, views };
        cache = fallback;
        return fallback;
      })
      .finally(() => {
        inflight = null;
      });
  }
  return inflight;
}

export async function warmFeatureFlags(): Promise<void> {
  await ensureCache(true);
}

export async function listFeatureFlags(): Promise<FeatureFlagView[]> {
  const state = await ensureCache();
  return state.views;
}

export async function listClientFeatureFlags(): Promise<Record<string, boolean>> {
  const views = await listFeatureFlags();
  const flags: Record<string, boolean> = {};
  for (const view of views) {
    if (view.clientVisible) flags[view.key] = view.enabled;
  }
  return flags;
}

export async function isFeatureEnabled(key: FeatureFlagKey): Promise<boolean> {
  const state = await ensureCache();
  return state.resolved.get(key) ?? FEATURE_FLAG_REGISTRY[key].defaultEnabled;
}

export function isFeatureEnabledSync(key: FeatureFlagKey): boolean {
  if (cache) {
    const hit = cache.resolved.get(key);
    if (hit !== undefined) return hit;
  }
  void ensureCache();
  const meta = FEATURE_FLAG_REGISTRY[key];
  return resolveFeatureEnabled({
    envOverride: readEnvOverride(meta.envKeys),
    dbEnabled: undefined,
    defaultEnabled: meta.defaultEnabled,
  });
}

export async function patchFeatureFlag(key: string, enabled: boolean): Promise<FeatureFlagView> {
  if (!isFeatureFlagKey(key)) {
    throw Object.assign(new Error('UNKNOWN_FLAG'), { code: 'UNKNOWN_FLAG' });
  }
  await prisma.featureFlag.upsert({
    where: { key },
    create: {
      key,
      enabled,
      description: FEATURE_FLAG_REGISTRY[key].description,
    },
    update: {
      enabled,
      description: FEATURE_FLAG_REGISTRY[key].description,
    },
  });
  const state = await ensureCache(true);
  const view = state.views.find((item) => item.key === key);
  if (!view) {
    throw Object.assign(new Error('UNKNOWN_FLAG'), { code: 'UNKNOWN_FLAG' });
  }
  return view;
}
