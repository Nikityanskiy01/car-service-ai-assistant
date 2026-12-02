import { api } from '../client';
import type { ServiceBooking } from '../../types/dashboard';
import { serviceBookingListSchema, serviceBookingPageSchema, serviceBookingSchema } from '../schemas';

export function listBookings() {
  return api('/bookings', { schema: serviceBookingListSchema });
}

export async function listStaffBookings() {
  const items: ServiceBooking[] = [];
  let cursor: string | undefined;
  for (let i = 0; i < 20; i += 1) {
    const search = new URLSearchParams({ page: 'cursor', limit: '100' });
    if (cursor) search.set('cursor', cursor);
    const data = await api(`/bookings?${search}`, { schema: serviceBookingPageSchema });
    items.push(...(data.items || []));
    if (!data.nextCursor) break;
    cursor = data.nextCursor;
  }
  return items;
}

export function getBooking(bookingId: string) {
  return api(`/bookings/${bookingId}`, { schema: serviceBookingSchema });
}

export function cancelBooking(bookingId: string) {
  return api(`/bookings/${bookingId}`, {
    method: 'PATCH',
    body: { status: 'CANCELLED' },
    schema: serviceBookingSchema,
  });
}

export function rescheduleBooking(bookingId: string, preferredAt: string) {
  return api(`/bookings/${bookingId}`, {
    method: 'PATCH',
    body: { preferredAt },
    schema: serviceBookingSchema,
  });
}

export function createStaffBooking(body: {
  preferredAt: string;
  serviceRequestId: string;
  notes?: string | null;
  vehicleId?: string | null;
}) {
  return api('/bookings', { method: 'POST', body, schema: serviceBookingSchema });
}

export function patchBooking(
  bookingId: string,
  body: {
    status?: 'PENDING' | 'CONFIRMED' | 'ARRIVED' | 'NO_SHOW' | 'CANCELLED';
    preferredAt?: string;
    notes?: string | null;
  },
) {
  return api(`/bookings/${bookingId}`, { method: 'PATCH', body, schema: serviceBookingSchema });
}

export type BookingAuditEntry = {
  id: string;
  createdAt: string;
  actor?: { id: string; fullName: string; email: string } | null;
  changes: Record<string, { from: unknown; to: unknown }>;
};

export function getBookingAudit(bookingId: string) {
  return api<BookingAuditEntry[]>(`/bookings/${bookingId}/audit`);
}
