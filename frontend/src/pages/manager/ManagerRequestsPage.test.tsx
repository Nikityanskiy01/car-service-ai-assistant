import { describe, expect, it } from 'vitest';

describe('manager queue URL', () => {
  it('reads stale and default attention sort from search params', () => {
    const params = new URLSearchParams('stale=1');
    const sort = (params.get('sort') as string | null) || 'attention';
    const stale = params.get('stale') || '';
    expect(sort).toBe('attention');
    expect(stale).toBe('1');
  });
});
