import { describe, expect, it } from 'vitest';
import type { ConversationListItem } from '../../api/dashboard';
import {
  mergeDialogListItems,
  resolveActiveConversation,
  resolveActiveConversationId,
  syncPinnedConversation,
} from './messengerConversationState';

function item(
  requestId: string,
  unreadCount = 0,
  customerName = 'Клиент',
): ConversationListItem {
  return {
    requestId,
    status: 'IN_PROGRESS',
    customerName,
    phone: null,
    isGuest: false,
    vehicle: 'Test',
    lastMessage: null,
    unreadCount,
    updatedAt: '2026-12-01T00:00:00.000Z',
  };
}

describe('resolveActiveConversationId', () => {
  it('keeps URL selection on desktop when list becomes empty', () => {
    expect(resolveActiveConversationId('req-open', false, undefined)).toBe('req-open');
  });

  it('does not auto-pick first item on mobile without URL', () => {
    expect(resolveActiveConversationId('', true, 'req-1')).toBe('');
  });
});

describe('resolveActiveConversation', () => {
  it('uses pinned meta when unread filter no longer returns the open dialog', () => {
    const pinned = item('req-a', 5, 'Иван');
    const afterRead = item('req-a', 0, 'Иван');

    expect(resolveActiveConversation([], 'req-a', afterRead)).toEqual(afterRead);
    expect(resolveActiveConversation([], 'req-a', pinned)).toEqual(pinned);
  });

  it('prefers fresh list row over pinned snapshot', () => {
    const pinned = item('req-a', 5);
    const fresh = item('req-a', 0, 'Обновлён');
    expect(resolveActiveConversation([fresh], 'req-a', pinned)).toEqual(fresh);
  });
});

describe('mergeDialogListItems', () => {
  it('prepends pinned open dialog after it drops out of unread results', () => {
    const unreadOnly = [item('req-b', 2)];
    const pinned = item('req-a', 0);

    expect(mergeDialogListItems(unreadOnly, 'req-a', pinned)).toEqual([
      { ...pinned, unreadCount: 0 },
      ...unreadOnly,
    ]);
  });

  it('does not duplicate when dialog is still in filtered list', () => {
    const list = [item('req-a', 1), item('req-b', 3)];
    const pinned = item('req-a', 1);
    expect(mergeDialogListItems(list, 'req-a', pinned)).toEqual(list);
  });
});

describe('syncPinnedConversation', () => {
  it('clears pin when selection is cleared', () => {
    expect(syncPinnedConversation('', [item('req-a')], item('req-a'))).toBeNull();
  });

  it('updates pin from list when available', () => {
    const updated = item('req-a', 0, 'Новое имя');
    expect(syncPinnedConversation('req-a', [updated], item('req-a', 5))).toEqual(updated);
  });

  it('retains pin after send when conversation leaves unread filter (regression)', () => {
    const beforeSend = item('req-a', 3);
    const afterListRefetch: ConversationListItem[] = [];

    const pinAfterOpen = syncPinnedConversation('req-a', [beforeSend], null);
    expect(pinAfterOpen).toEqual(beforeSend);

    const pinAfterSend = syncPinnedConversation('req-a', afterListRefetch, pinAfterOpen);
    expect(pinAfterSend).toEqual(beforeSend);
    expect(resolveActiveConversation(afterListRefetch, 'req-a', pinAfterSend)).toEqual(beforeSend);
    const merged = mergeDialogListItems(afterListRefetch, 'req-a', pinAfterSend);
    expect(merged).toHaveLength(1);
    expect(merged[0]?.requestId).toBe('req-a');
    expect(merged[0]?.unreadCount).toBe(0);
  });
});