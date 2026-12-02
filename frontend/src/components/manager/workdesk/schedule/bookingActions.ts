import type { ServiceBooking } from '../../../../types/dashboard';
import { bookingPhone } from './serviceTime';

export type BookingActionId =
  | 'call'
  | 'confirm'
  | 'arrive'
  | 'reschedule'
  | 'noshow'
  | 'cancel'
  | 'open';

export type BookingAction = {
  id: BookingActionId;
  label: string;
  destructive?: boolean;
};

const LABELS: Record<BookingActionId, string> = {
  call: 'Позвонить',
  confirm: 'Подтвердить',
  arrive: 'Отметить прибытие',
  reschedule: 'Перенести запись',
  noshow: 'Отметить неявку',
  cancel: 'Отменить запись',
  open: 'Открыть запись',
};

/**
 * Допустимые действия по фактическому статусу записи.
 * Перенос и отметка визита — только пока запись ещё впереди по статусу
 * (PENDING / CONFIRMED): так же, как клиентский контракт переноса.
 * Смена уже закрытых статусов остаётся в карточке записи.
 */
export function bookingActions(
  booking: Pick<ServiceBooking, 'status' | 'client' | 'guestPhone'>,
  canManage: boolean,
): BookingAction[] {
  const status = booking.status;
  const openVisit = status === 'PENDING' || status === 'CONFIRMED';
  const ids: BookingActionId[] = [];
  if (bookingPhone(booking)) ids.push('call');
  if (!canManage) {
    ids.push('open');
    return ids.map(toAction);
  }
  if (status === 'PENDING') ids.push('confirm');
  if (openVisit) ids.push('arrive', 'reschedule', 'noshow');
  if (status !== 'CANCELLED' && status !== 'ARRIVED') ids.push('cancel');
  ids.push('open');
  return ids.map(toAction);
}

function toAction(id: BookingActionId): BookingAction {
  return {
    id,
    label: LABELS[id],
    destructive: id === 'cancel' || id === 'noshow',
  };
}

export function primaryAction(actions: BookingAction[]) {
  return actions.find((action) => action.id === 'confirm') || actions.find((action) => action.id === 'arrive') || null;
}
