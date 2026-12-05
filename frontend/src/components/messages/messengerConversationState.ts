import type { ConversationListItem } from '../../api/dashboard';

/** ID диалога для треда: URL приоритетнее автовыбора первого в списке. */
export function resolveActiveConversationId(
  selectedId: string,
  isMobile: boolean,
  firstFilteredId: string | undefined,
): string {
  if (selectedId) return selectedId;
  if (isMobile) return '';
  return firstFilteredId ?? '';
}

/**
 * Метаданные открытого диалога: из актуального списка или «закреплённая» копия,
 * пока пользователь не переключился на другой диалог.
 */
export function resolveActiveConversation(
  items: ConversationListItem[],
  activeId: string,
  pinned: ConversationListItem | null,
): ConversationListItem | null {
  if (!activeId) return null;
  const fromList = items.find((item) => item.requestId === activeId);
  if (fromList) return fromList;
  if (pinned?.requestId === activeId) return pinned;
  return null;
}

/**
 * Список в сайдбаре: открытый диалог остаётся видимым, даже если фильтр его уже не возвращает.
 */
export function mergeDialogListItems(
  items: ConversationListItem[],
  activeId: string,
  pinned: ConversationListItem | null,
): ConversationListItem[] {
  if (!activeId || items.some((item) => item.requestId === activeId)) return items;
  if (pinned?.requestId === activeId) {
    const row = { ...pinned, unreadCount: 0 };
    return [row, ...items];
  }
  return items;
}

/** Обновить закрепление при выборе или при свежих данных из API. */
export function syncPinnedConversation(
  selectedId: string,
  items: ConversationListItem[],
  currentPinned: ConversationListItem | null,
): ConversationListItem | null {
  if (!selectedId) return null;
  const fromList = items.find((item) => item.requestId === selectedId);
  if (fromList) return fromList;
  if (currentPinned?.requestId === selectedId) return currentPinned;
  return null;
}