export const FEATURE_FLAG_REGISTRY = {
  consult_public: {
    description: 'Публичная ИИ-диагностика',
    defaultEnabled: true,
    clientVisible: true,
    envKeys: ['FEATURE_CONSULT_PUBLIC', 'LLM_ENABLED'] as const,
  },
  booking_public: {
    description: 'Публичная онлайн-запись',
    defaultEnabled: true,
    clientVisible: true,
    envKeys: ['FEATURE_BOOKING_PUBLIC'] as const,
  },
  diagnosis_async: {
    description: 'Асинхронный диагноз через очередь',
    defaultEnabled: false,
    clientVisible: false,
    envKeys: ['FEATURE_DIAGNOSIS_ASYNC', 'DIAGNOSIS_ASYNC_ENABLED'] as const,
  },
  case_memory_semantic: {
    description: 'Семантическая память кейсов',
    defaultEnabled: true,
    clientVisible: false,
    envKeys: ['FEATURE_CASE_MEMORY_SEMANTIC', 'CASE_MEMORY_SEMANTIC_ENABLED'] as const,
  },
} as const;

export type FeatureFlagKey = keyof typeof FEATURE_FLAG_REGISTRY;

export const FEATURE_FLAG_KEYS = Object.keys(FEATURE_FLAG_REGISTRY) as FeatureFlagKey[];

export function isFeatureFlagKey(value: string): value is FeatureFlagKey {
  return value in FEATURE_FLAG_REGISTRY;
}

/**
 * FEATURE_* — жёсткий override.
 * Остальные mapped env (LLM_ENABLED и т.п.) только выключают флаг.
 */
export function readEnvOverride(
  envKeys: readonly string[],
  env: NodeJS.ProcessEnv = process.env,
): boolean | undefined {
  for (const key of envKeys) {
    const raw = env[key];
    if (raw === undefined || raw === '') continue;
    const on = raw === 'true' || raw === '1';
    const off = raw === 'false' || raw === '0';
    if (!on && !off) continue;
    if (key.startsWith('FEATURE_')) return on;
    if (off) return false;
  }
  return undefined;
}

export function resolveFeatureEnabled(opts: {
  envOverride: boolean | undefined;
  dbEnabled: boolean | undefined;
  defaultEnabled: boolean;
}): boolean {
  if (opts.envOverride !== undefined) return opts.envOverride;
  if (opts.dbEnabled !== undefined) return opts.dbEnabled;
  return opts.defaultEnabled;
}
