import prisma from '../../lib/prisma.js';
import { AppError } from '../../lib/errors.js';
import { assertPreferredAtInBookingWindow } from '../../lib/bookingHours.js';
import { assertSlotAvailable } from '../../lib/slotCapacity.js';
import { publishManagerEvent } from '../../lib/liveEvents.js';
import { notifyBookingCreated } from '../notifications/clientNotify.service.js';
import { notifyRequestAudience } from '../notifications/staffNotify.service.js';
import { assertStatusTransition } from '../../lib/requestStatus.js';
import { logStatusChange } from '../serviceRequests/service/helpers.js';

const BOOKING_INCLUDE = {
  client: { select: { id: true, fullName: true, phone: true, email: true } },
  vehicle: { select: { id: true, make: true, model: true, year: true, licensePlate: true } },
  serviceRequest: {
    select: {
      id: true,
      status: true,
      assignedManagerId: true,
      snapshotMake: true,
      snapshotModel: true,
      snapshotSymptoms: true,
    },
  },
};

/**
 * Менеджер назначает слот по заявке. Статус PENDING: клиент видит запись,
 * но она не окончательная, пока её не согласуют и не подтвердят.
 */
export async function createStaffBooking(user: any, { preferredAt, serviceRequestId, notes, vehicleId, promoteRequestToScheduled }: any) {
  if (user.role !== 'MANAGER' && user.role !== 'ADMINISTRATOR') {
    throw new AppError(403, 'Недостаточно прав для выполнения действия.', 'FORBIDDEN');
  }
  if (!serviceRequestId) {
    throw new AppError(400, 'Укажите заявку, к которой назначаете запись', 'BAD_REQUEST');
  }

  const at = new Date(preferredAt);
  if (Number.isNaN(at.getTime())) throw new AppError(400, 'Укажите корректную дату и время.', 'BAD_REQUEST');
  const slot = assertPreferredAtInBookingWindow(at);
  if (!slot.ok) throw new AppError(400, slot.message || 'Слот недоступен', 'BAD_REQUEST');
  if (at.getTime() <= Date.now()) {
    throw new AppError(400, 'Выберите дату и время в будущем', 'BAD_REQUEST');
  }

  const request = await prisma.serviceRequest.findUnique({ where: { id: serviceRequestId } });
  if (!request) throw new AppError(404, 'Заявка не найдена', 'NOT_FOUND');
  if (request.status === 'COMPLETED' || request.status === 'CANCELLED') {
    throw new AppError(400, 'Нельзя назначить запись по закрытой заявке', 'BAD_REQUEST');
  }

  const resolvedVehicleId = vehicleId || request.vehicleId || null;
  if (resolvedVehicleId && request.clientId) {
    const vehicle = await prisma.clientVehicle.findFirst({
      where: { id: resolvedVehicleId, clientId: request.clientId },
      select: { id: true },
    });
    if (!vehicle) throw new AppError(400, 'Автомобиль не найден в гараже клиента', 'BAD_REQUEST');
  }

  const guestName = request.clientId ? null : (request.guestName || 'Клиент').slice(0, 120);
  const guestPhone = request.clientId ? null : request.guestPhone;
  const guestEmail = request.clientId ? null : request.guestEmail;

  const booking = await prisma.$transaction(async (tx) => {
    await assertSlotAvailable(tx, at);
    const created = await tx.serviceBooking.create({
      data: {
        clientId: request.clientId,
        guestName,
        guestPhone,
        guestEmail,
        preferredAt: at,
        serviceRequestId: request.id,
        vehicleId: resolvedVehicleId,
        notes: notes ? String(notes).slice(0, 2000) : null,
        status: 'PENDING',
      },
      include: BOOKING_INCLUDE,
    });
    await tx.serviceBookingAuditLog.create({
      data: {
        bookingId: created.id,
        actorId: user.id,
        changes: {
          status: { from: null, to: 'PENDING' },
          preferredAt: { from: null, to: at.toISOString() },
          serviceRequestId: { from: null, to: request.id },
        },
      },
    });
    return created;
  });

  await notifyBookingCreated(booking, { proposedByStaff: true });
  publishManagerEvent({ type: 'booking.created', requestId: request.id });
  if (promoteRequestToScheduled && request.status !== 'SCHEDULED') {
    try {
      assertStatusTransition(request.status, 'SCHEDULED');
      const written = await prisma.serviceRequest.updateMany({
        where: { id: request.id, version: request.version },
        data: {
          status: 'SCHEDULED',
          version: { increment: 1 },
          firstResponseAt: request.firstResponseAt || new Date(),
          assignedManagerId: request.assignedManagerId || user.id,
        },
      });
      if (written.count) {
        await logStatusChange({
          requestId: request.id,
          actorId: user.id,
          fromStatus: request.status,
          toStatus: 'SCHEDULED',
        });
        publishManagerEvent({ type: 'request.updated', requestId: request.id });
      }
    } catch {
      /* запись уже создана; статус заявки остаётся прежним, если переход недоступен */
    }
  }
  await notifyRequestAudience(request, {
    kind: 'BOOKING_STAFF',
    title: 'Назначен визит',
    body: 'По заявке поставлена запись.',
    dedupeKey: `staff-booking:${booking.id}`,
  });
  return booking;
}
