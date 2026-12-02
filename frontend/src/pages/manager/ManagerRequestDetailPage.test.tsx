import { describe, expect, it } from 'vitest';
import { MANAGER_REQUEST_TABS } from './useManagerRequestDetail';

describe('ManagerRequestDetail tabs', () => {
  it('keeps tab ids that can live in the URL', () => {
    expect(MANAGER_REQUEST_TABS.map((tab) => tab.id)).toEqual([
      'summary',
      'consultation',
      'messages',
      'works',
      'history',
    ]);
  });
});
