import { AppError } from './errors.js';

export const REQUEST_STATUSES = ['NEW', 'IN_PROGRESS', 'SCHEDULED', 'COMPLETED', 'CANCELLED'] as const;
export type RequestStatus = (typeof REQUEST_STATUSES)[number];

/** Разрешённые переходы. COMPLETED терминален. CANCELLED можно открыть снова. */
export const REQUEST_STATUS_TRANSITIONS: Record<RequestStatus, RequestStatus[]> = {
  NEW: ['IN_PROGRESS', 'CANCELLED'],
  IN_PROGRESS: ['SCHEDULED', 'COMPLETED', 'CANCELLED'],
  SCHEDULED: ['IN_PROGRESS', 'COMPLETED', 'CANCELLED'],
  COMPLETED: [],
  CANCELLED: ['NEW', 'IN_PROGRESS'],
};

export const STALE_HOURS = 4;
export const FEEDBACK_PENDING_HOURS = 24;
export const CALL_OUTCOMES = ['DID_NOT_REACH', 'AGREED', 'RESCHEDULE'];

export function queueBadgeCount({
  newCount,
  slaCount,
  slaNewCount,
}: {
  newCount: number;
  slaCount: number;
  slaNewCount: number;
}) {
  return slaCount + Math.max(0, newCount - slaNewCount);
}

export function allowedNextStatuses(from: RequestStatus) {
  return REQUEST_STATUS_TRANSITIONS[from] || [];
}

export function assertStatusTransition(from: RequestStatus, to: RequestStatus) {
  if (from === to) return;
  const allowed = allowedNextStatuses(from);
  if (!allowed.includes(to)) {
    throw new AppError(
      400,
      `Нельзя сменить статус «${from}» на «${to}». Доступно: ${allowed.join(', ') || 'нет'}.`,
      'INVALID_STATUS_TRANSITION',
    );
  }
}
