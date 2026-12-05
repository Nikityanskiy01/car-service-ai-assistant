import { formatVehicleTitle } from '../../api/vehicles';
import { formatBookingDateParts } from '../../lib/bookingDisplay';
import { formatRequestNumber } from '../../lib/labels';
import { formatPhoneDisplay } from '../../lib/phone';
import { isVisitConfirmed } from '../client-cases/visitStatusCopy';
import { STORAGE_KEYS } from '../../lib/storageKeys';

export type BookingSuccessView = {
  bookingId: string;
  requestNumber: string;
  headline: string;
  lead: string;
  status: string;
  statusLabel: string;
  statusHint: string;
  preferredAtLabel: string;
  serviceLabel: string | null;
  vehicleLabel: string | null;
  phoneLabel: string | null;
  savedAt: string;
};

const PUBLIC_STATUS_LABEL: Record<string, string> = {
  PENDING: 'Ожидает подтверждения',
  CONFIRMED: 'Подтверждена сервисом',
  ARRIVED: 'Клиент приехал',
  NO_SHOW: 'Неявка',
  CANCELLED: 'Отменена',
};

const PUBLIC_STATUS_HINT: Record<string, string> = {
  PENDING: 'Время визита ещё не согласовано — администратор свяжется с вами.',
  CONFIRMED: 'Время согласовано. Ждём вас в сервис в указанное время.',
  ARRIVED: 'Вы отмечены на ресепшене — мастер продолжит работу по записи.',
  NO_SHOW: 'По этой записи зафиксирована неявка. Позвоните в сервис, если нужна новая дата.',
  CANCELLED: 'Запись отменена. Оформите новую заявку при необходимости.',
};

export type CreatedBookingPayload = {
  id: string;
  status?: string;
  preferredAt?: string;
  guestName?: string | null;
  guestPhone?: string | null;
  notes?: string | null;
  vehicle?: {
    make?: string;
    model?: string;
    year?: number | null;
    licensePlate?: string | null;
  } | null;
  serviceRequest?: {
    snapshotMake?: string | null;
    snapshotModel?: string | null;
  } | null;
};

function parseServiceFromNotes(notes: string | null | undefined): string | null {
  if (!notes) return null;
  const match = notes.match(/^Услуга:\s*(.+)$/m);
  return match?.[1]?.trim() || null;
}

function vehicleFromPayload(booking: CreatedBookingPayload, fallbackVehicle?: string | null): string | null {
  if (booking.vehicle) {
    const title = formatVehicleTitle({
      make: booking.vehicle.make ?? '',
      model: booking.vehicle.model ?? '',
      year: booking.vehicle.year ?? null,
    });
    const plate = booking.vehicle.licensePlate?.trim();
    return [title, plate].filter(Boolean).join(' · ') || null;
  }
  const sr = booking.serviceRequest;
  if (sr) {
    const car = [sr.snapshotMake, sr.snapshotModel].filter(Boolean).join(' ');
    if (car) return car;
  }
  const fb = fallbackVehicle?.trim();
  return fb || null;
}

function serviceLabelFromContext(
  booking: CreatedBookingPayload,
  serviceTitle?: string | null,
): string | null {
  const fromPrefill = serviceTitle?.trim();
  if (fromPrefill) return fromPrefill;
  const fromNotes = parseServiceFromNotes(booking.notes);
  if (fromNotes) return fromNotes;
  return null;
}

function headlineForStatus(status: string): string {
  return isVisitConfirmed(status) ? 'Вы успешно записались!' : 'Заявка на запись принята';
}

function leadForStatus(status: string): string {
  if (isVisitConfirmed(status)) {
    return 'Мы ждём вас в сервис в согласованное время. Если планы изменятся — позвоните нам заранее.';
  }
  return 'Заявка получена. Администратор свяжется с вами, чтобы подтвердить время визита — держите телефон под рукой.';
}

export function buildBookingSuccessView(
  booking: CreatedBookingPayload,
  context: {
    phone?: string;
    serviceTitle?: string | null;
    vehicleTitle?: string | null;
  } = {},
): BookingSuccessView {
  const status = String(booking.status || 'PENDING').toUpperCase();
  const preferredAt = booking.preferredAt || '';
  const dateParts = preferredAt ? formatBookingDateParts(preferredAt) : null;
  const preferredAtLabel = dateParts ? `${dateParts.day}, ${dateParts.time}` : '—';

  const phoneRaw = booking.guestPhone || context.phone || '';
  const phoneLabel = phoneRaw ? formatPhoneDisplay(phoneRaw) : null;

  return {
    bookingId: booking.id,
    requestNumber: formatRequestNumber(booking.id),
    headline: headlineForStatus(status),
    lead: leadForStatus(status),
    status,
    statusLabel: PUBLIC_STATUS_LABEL[status] || status,
    statusHint: PUBLIC_STATUS_HINT[status] || 'Статус записи обновится после обработки заявки.',
    preferredAtLabel,
    serviceLabel: serviceLabelFromContext(booking, context.serviceTitle),
    vehicleLabel: vehicleFromPayload(booking, context.vehicleTitle),
    phoneLabel: phoneLabel === '—' ? null : phoneLabel,
    savedAt: new Date().toISOString(),
  };
}

export function loadBookingSuccess(): BookingSuccessView | null {
  try {
    const raw = sessionStorage.getItem(STORAGE_KEYS.bookingSuccessResult);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as BookingSuccessView;
    if (!parsed?.bookingId) return null;
    return parsed;
  } catch {
    return null;
  }
}

export function saveBookingSuccess(view: BookingSuccessView) {
  sessionStorage.setItem(STORAGE_KEYS.bookingSuccessResult, JSON.stringify(view));
}

export function clearBookingSuccess() {
  sessionStorage.removeItem(STORAGE_KEYS.bookingSuccessResult);
}