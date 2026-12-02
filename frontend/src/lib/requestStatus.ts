import type { ServiceRequestStatus } from '../types/serviceRequest';

export const REQUEST_STATUSES: ServiceRequestStatus[] = [
  'NEW',
  'IN_PROGRESS',
  'SCHEDULED',
  'COMPLETED',
  'CANCELLED',
];

export const REQUEST_STATUS_TRANSITIONS: Record<ServiceRequestStatus, ServiceRequestStatus[]> = {
  NEW: ['IN_PROGRESS', 'CANCELLED'],
  IN_PROGRESS: ['SCHEDULED', 'COMPLETED', 'CANCELLED'],
  SCHEDULED: ['IN_PROGRESS', 'COMPLETED', 'CANCELLED'],
  COMPLETED: [],
  CANCELLED: ['NEW', 'IN_PROGRESS'],
};

export const STALE_HOURS = 4;
export const FEEDBACK_PENDING_HOURS = 24;
export const CALL_OUTCOMES = ['DID_NOT_REACH', 'AGREED', 'RESCHEDULE'] as const;
export type CallOutcome = (typeof CALL_OUTCOMES)[number];

export const QUEUE_IDS_STORAGE_KEY = 'managerQueueIds';

export function allowedNextStatuses(from: ServiceRequestStatus): ServiceRequestStatus[] {
  return REQUEST_STATUS_TRANSITIONS[from] || [];
}

export function queueBadgeCount(input: { newCount: number; slaCount: number; slaNewCount: number }) {
  return input.slaCount + Math.max(0, input.newCount - input.slaNewCount);
}

export function rememberQueueIds(ids: string[]) {
  try {
    sessionStorage.setItem(QUEUE_IDS_STORAGE_KEY, JSON.stringify(ids.slice(0, 200)));
  } catch {
    /* private mode */
  }
}

export function readQueueNeighbors(currentId: string) {
  try {
    const ids = JSON.parse(sessionStorage.getItem(QUEUE_IDS_STORAGE_KEY) || '[]') as string[];
    const index = ids.indexOf(currentId);
    if (index < 0) return { prevId: null, nextId: null, index: -1, total: ids.length };
    return {
      prevId: ids[index - 1] || null,
      nextId: ids[index + 1] || null,
      index,
      total: ids.length,
    };
  } catch {
    return { prevId: null, nextId: null, index: -1, total: 0 };
  }
}
