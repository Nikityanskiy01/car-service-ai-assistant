import { describe, expect, it } from '@jest/globals';
import { readEnvOverride, resolveFeatureEnabled } from '../../src/modules/featureFlags/featureFlags.registry.js';

describe('feature flag resolve', () => {
  it('FEATURE_* overrides db and default', () => {
    expect(
      readEnvOverride(['FEATURE_CONSULT_PUBLIC', 'LLM_ENABLED'], {
        FEATURE_CONSULT_PUBLIC: 'false',
        LLM_ENABLED: 'true',
      }),
    ).toBe(false);
    expect(
      resolveFeatureEnabled({ envOverride: false, dbEnabled: true, defaultEnabled: true }),
    ).toBe(false);
  });

  it('mapped env only force-off', () => {
    expect(readEnvOverride(['FEATURE_CONSULT_PUBLIC', 'LLM_ENABLED'], { LLM_ENABLED: 'true' })).toBeUndefined();
    expect(readEnvOverride(['FEATURE_CONSULT_PUBLIC', 'LLM_ENABLED'], { LLM_ENABLED: 'false' })).toBe(false);
  });

  it('falls back to db then default', () => {
    expect(resolveFeatureEnabled({ envOverride: undefined, dbEnabled: false, defaultEnabled: true })).toBe(false);
    expect(resolveFeatureEnabled({ envOverride: undefined, dbEnabled: undefined, defaultEnabled: true })).toBe(true);
  });
});
