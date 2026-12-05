import { describe, expect, it } from 'vitest';
import { isFlagEditable, sourceLabel } from './featureFlagsUi';
import type { AdminFeatureFlag } from '../api/schemas';

function row(partial: Partial<AdminFeatureFlag>): AdminFeatureFlag {
  return {
    key: 'consult_public',
    enabled: true,
    dbEnabled: true,
    envOverride: null,
    source: 'db',
    description: '',
    clientVisible: true,
    ...partial,
  };
}

describe('featureFlagsUi', () => {
  it('locks flag when env override is set', () => {
    expect(isFlagEditable(row({ envOverride: false, source: 'env' }))).toBe(false);
    expect(isFlagEditable(row({ envOverride: null }))).toBe(true);
  });

  it('sourceLabel reflects env vs db', () => {
    expect(sourceLabel(row({ source: 'env', envOverride: true }))).toContain('серверной');
    expect(sourceLabel(row({ source: 'db', envOverride: null }))).toContain('кабинета');
  });
});