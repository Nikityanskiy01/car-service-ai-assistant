import type { ServiceBooking } from '../../../../types/dashboard';

/** Часовой пояс окна записи сервиса. Совпадает с backend/src/lib/bookingHours.ts */
export const SERVICE_TIME_ZONE = 'Europe/Moscow';

export function serviceDayKey(date: Date, timeZone = SERVICE_TIME_ZONE) {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(date);
}

export function isSameServiceDay(iso: string, now = new Date(), timeZone = SERVICE_TIME_ZONE) {
  const at = new Date(iso);
  if (Number.isNaN(at.getTime())) return false;
  return serviceDayKey(at, timeZone) === serviceDayKey(now, timeZone);
}

export function formatServiceTime(iso: string | Date | number, timeZone = SERVICE_TIME_ZONE) {
  const date = iso instanceof Date ? iso : new Date(iso);
  return new Intl.DateTimeFormat('ru-RU', {
    timeZone,
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).format(date);
}

export function formatServiceDayLabel(now = new Date(), timeZone = SERVICE_TIME_ZONE) {
  const label = new Intl.DateTimeFormat('ru-RU', {
    timeZone,
    day: 'numeric',
    month: 'long',
  }).format(now);
  return `Сегодня, ${label}`;
}

export function countdownLabel(targetIso: string, nowMs: number) {
  const diff = new Date(targetIso).getTime() - nowMs;
  if (!Number.isFinite(diff) || diff <= 0) return 'Сейчас';
  const minutes = Math.ceil(diff / 60_000);
  if (minutes < 60) return `Через ${minutes} мин`;
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  if (hours < 24) return rest ? `Через ${hours} ч ${rest} мин` : `Через ${hours} ч`;
  const days = Math.floor(hours / 24);
  const leftHours = hours % 24;
  return leftHours ? `Через ${days} дн. ${leftHours} ч` : `Через ${days} дн.`;
}

export function ruCount(n: number, one: string, few: string, many: string) {
  const n10 = n % 10;
  const n100 = n % 100;
  if (n10 === 1 && n100 !== 11) return `${n} ${one}`;
  if (n10 >= 2 && n10 <= 4 && (n100 < 12 || n100 > 14)) return `${n} ${few}`;
  return `${n} ${many}`;
}

const STATUS_LABEL: Record<string, string> = {
  PENDING: 'Ждёт подтверждения',
  CONFIRMED: 'Подтверждена',
  ARRIVED: 'Клиент приехал',
  NO_SHOW: 'Не приехал',
  CANCELLED: 'Отменена',
};

const STATUS_HINT: Record<string, string> = {
  PENDING: 'Время ещё не подтверждено. Пока статус такой, визит не считается согласованным.',
  CONFIRMED: 'Время согласовано. Это не значит, что клиент уже приехал.',
  ARRIVED: 'Клиент отмечен как приехавший. Ремонт при этом может быть ещё не закончен.',
  NO_SHOW: 'Клиент не пришёл на это время.',
  CANCELLED: 'Запись снята и не входит в визиты дня.',
};

export const CLARIFY_HINT = 'Время прошло, а приезд или неявка ещё не отмечены. Статус сам не меняется.';

export function bookingStatusLabel(status: string) {
  return STATUS_LABEL[status] || status;
}

export function bookingStatusHint(status: string) {
  return STATUS_HINT[status] || 'Статус этой записи.';
}

export function statusTone(status: string) {
  switch (status) {
    case 'CONFIRMED':
      return 'confirmed';
    case 'PENDING':
      return 'waiting';
    case 'ARRIVED':
      return 'arrived';
    case 'NO_SHOW':
      return 'missed';
    case 'CANCELLED':
      return 'cancelled';
    default:
      return 'muted';
  }
}

/** Прошедшее время само по себе не закрывает визит. */
export function isUnresolvedPastStatus(status: string) {
  return status === 'PENDING' || status === 'CONFIRMED';
}

/** Отменённые, неявка и уже прибывшие не считаются ближайшей записью. */
export function isUpcomingEligible(status: string) {
  return status === 'PENDING' || status === 'CONFIRMED';
}

export type AgendaSplit = {
  past: ServiceBooking[];
  next: ServiceBooking | null;
  later: ServiceBooking[];
  unresolvedPast: number;
  total: number;
  confirmed: number;
  waiting: number;
};

export function splitAgenda(bookings: ServiceBooking[], nowMs: number): AgendaSplit {
  const sorted = [...bookings].sort((a, b) => {
    const delta = new Date(a.preferredAt).getTime() - new Date(b.preferredAt).getTime();
    if (delta !== 0) return delta;
    return a.id.localeCompare(b.id);
  });
  const past: ServiceBooking[] = [];
  const upcoming: ServiceBooking[] = [];
  for (const booking of sorted) {
    const at = new Date(booking.preferredAt).getTime();
    if (!Number.isFinite(at) || at < nowMs) past.push(booking);
    else upcoming.push(booking);
  }
  const next = upcoming.find((booking) => isUpcomingEligible(booking.status)) ?? null;
  const later = next ? upcoming.filter((booking) => booking.id !== next.id) : upcoming;
  return {
    past,
    next,
    later,
    unresolvedPast: past.filter((booking) => isUnresolvedPastStatus(booking.status)).length,
    total: sorted.length,
    confirmed: sorted.filter((booking) => booking.status === 'CONFIRMED').length,
    waiting: sorted.filter((booking) => booking.status === 'PENDING').length,
  };
}

export function bookingCustomer(booking: ServiceBooking) {
  return booking.client?.fullName || booking.guestName || 'Клиент';
}

export function bookingVehicle(booking: ServiceBooking) {
  const fromVehicle = [booking.vehicle?.make, booking.vehicle?.model].filter(Boolean).join(' ');
  if (fromVehicle) return fromVehicle;
  return [booking.serviceRequest?.snapshotMake, booking.serviceRequest?.snapshotModel].filter(Boolean).join(' ');
}

export function bookingPurpose(booking: ServiceBooking) {
  const notes = (booking.notes || '').replace('[workdesk-fixture]', '').trim();
  return booking.serviceName || notes || booking.serviceRequest?.snapshotSymptoms || '';
}

export function bookingPhone(booking: {
  client?: { phone?: string | null } | null;
  guestPhone?: string | null;
}) {
  return (booking.client?.phone || booking.guestPhone || '').trim();
}
