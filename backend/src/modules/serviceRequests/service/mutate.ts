import { apiMessages } from '../../../config/apiMessages.js';
import prisma from '../../../lib/prisma.js';
import { AppError } from '../../../lib/errors.js';
import { enqueueOutboxEvent } from '../../integrations/integrations.service.js';
import { assertStatusTransition, CALL_OUTCOMES } from '../../../lib/requestStatus.js';
import { logStatusChange } from './helpers.js';
import { publishManagerEvent } from '../../../lib/liveEvents.js';
import { notifyClientSafe } from '../../notifications/clientNotify.service.js';
import { notifyStaffInbox } from '../../notifications/staffNotify.service.js';

export async function patchRequestStatus(
  requestId: any,
  user: any,
  { status, expectedVersion, staffNote, callOutcome }: any,
) {
  if (user.role !== 'MANAGER' && user.role !== 'ADMINISTRATOR') {
    throw new AppError(403, 'Недостаточно прав для выполнения действия.', 'FORBIDDEN');
  }
  if (expectedVersion == null || !Number.isInteger(expectedVersion)) {
    throw new AppError(400, apiMessages.serviceRequest.expectedVersionRequired, 'BAD_REQUEST');
  }
  if (!status && staffNote === undefined && !callOutcome) {
    throw new AppError(400, 'Нужно передать статус, заметку или исход звонка.', 'BAD_REQUEST');
  }

  const existing = await prisma.serviceRequest.findUnique({
    where: { id: requestId },
    include: { bookings: { select: { id: true, status: true } } },
  });
  if (!existing) throw new AppError(404, 'Запрошенные данные не найдены.', 'NOT_FOUND');

  const data: any = {
    version: { increment: 1 },
    assignedManagerId: existing.assignedManagerId || user.id,
  };

  if (status && status !== existing.status) {
    assertStatusTransition(existing.status, status);
    if (status === 'SCHEDULED') {
      const openBooking = (existing.bookings || []).some((row: any) => row.status !== 'CANCELLED');
      if (!openBooking) {
        throw new AppError(400, 'Сначала назначьте запись, затем статус «Запланирована».', 'BOOKING_REQUIRED');
      }
    }
    data.status = status;
  }

  if (staffNote !== undefined) {
    data.staffNote = staffNote == null ? null : String(staffNote).slice(0, 4000);
  }

  if (callOutcome) {
    if (!CALL_OUTCOMES.includes(callOutcome)) {
      throw new AppError(400, 'Неизвестный исход звонка.', 'BAD_REQUEST');
    }
    const previous = Array.isArray(existing.callLog) ? existing.callLog : [];
    data.callLog = [...previous, { at: new Date().toISOString(), outcome: String(callOutcome), actorId: user.id }];
    if (!existing.firstResponseAt && (callOutcome === 'AGREED' || callOutcome === 'RESCHEDULE')) {
      data.firstResponseAt = new Date();
    }
  }

  const result = await prisma.serviceRequest.updateMany({
    where: { id: requestId, version: expectedVersion },
    data,
  });
  if (result.count === 0) {
    throw new AppError(409, 'Конфликт версий. Обновите данные и повторите действие.', 'CONFLICT');
  }
  if (status && status !== existing.status) {
    await logStatusChange({
      requestId,
      actorId: user.id,
      fromStatus: existing.status,
      toStatus: status,
    });
  }
  const row = await prisma.serviceRequest.findUnique({ where: { id: requestId } });
  if (status && status !== existing.status) {
    await enqueueOutboxEvent({
      eventType: 'request.updated',
      entityType: 'service_request',
      entityId: requestId,
      payloadJson: { status },
    });
    if (status === 'COMPLETED' && existing.clientId) {
      await notifyClientSafe(existing.clientId, {
        kind: 'REQUEST_COMPLETED',
        title: 'Заявка завершена',
        body: 'Итог ремонта и документы доступны в кабинете.',
        href: `/dashboard/client/cases/${requestId}?tab=progress`,
        dedupeKey: `request-completed:${requestId}`,
      });
    }
  }
  publishManagerEvent({ type: 'request.updated', requestId });
  return row;
}

export async function assignRequestToManager(requestId: any, user: any) {
  return assignRequestToManagerId(requestId, user, user.id);
}

export async function assignRequestToManagerId(requestId: any, user: any, managerId: any) {
  if (user.role !== 'MANAGER' && user.role !== 'ADMINISTRATOR') {
    throw new AppError(403, 'Недостаточно прав для выполнения действия.', 'FORBIDDEN');
  }
  const target = await prisma.user.findUnique({
    where: { id: managerId },
    select: { id: true, fullName: true, role: true, blocked: true },
  });
  if (!target || target.blocked) {
    throw new AppError(400, 'Менеджер не найден или заблокирован', 'BAD_REQUEST');
  }
  if (target.role !== 'MANAGER' && target.role !== 'ADMINISTRATOR') {
    throw new AppError(400, 'Пользователь не может быть назначен менеджером', 'BAD_REQUEST');
  }
  const row = await prisma.serviceRequest.findUnique({ where: { id: requestId } });
  if (!row) throw new AppError(404, 'Запрошенные данные не найдены.', 'NOT_FOUND');
  const updated = await prisma.serviceRequest.update({
    where: { id: requestId },
    data: { assignedManagerId: managerId, version: { increment: 1 } },
    include: { assignedManager: { select: { id: true, fullName: true } } },
  });
  publishManagerEvent({ type: 'request.assigned', requestId });
  if (managerId !== user.id) {
    await notifyStaffInbox([managerId], {
      kind: 'REQUEST_ASSIGNED',
      title: 'Вам назначили заявку',
      body: 'Откройте карточку и возьмите её в работу.',
      href: `/dashboard/manager/requests/${requestId}`,
      dedupeKey: `staff-assign:${requestId}:${managerId}:${updated.version}`,
    });
  }
  return updated;
}

export async function listStaffManagers() {
  const rows = await prisma.user.findMany({
    where: { role: { in: ['MANAGER', 'ADMINISTRATOR'] }, blocked: false },
    orderBy: { fullName: 'asc' },
    select: { id: true, fullName: true, email: true, role: true },
  });
  return { items: rows };
}

export async function bulkPatchStatuses(user: any, { ids, status }: any) {
  if (user.role !== 'MANAGER' && user.role !== 'ADMINISTRATOR') {
    throw new AppError(403, 'Недостаточно прав для выполнения действия.', 'FORBIDDEN');
  }
  const uniqueIds = Array.from(new Set((ids || []).map((v: any) => String(v)))) as string[];
  if (!uniqueIds.length) throw new AppError(400, 'Нужно передать список заявок', 'BAD_REQUEST');
  const rows = await prisma.serviceRequest.findMany({
    where: { id: { in: uniqueIds } },
    select: {
      id: true,
      status: true,
      version: true,
      firstResponseAt: true,
      bookings: { select: { status: true } },
    },
  });
  const results: Array<{ id: string; ok: boolean; error?: string; code?: string }> = [];
  let updated = 0;
  for (const row of rows) {
    try {
      assertStatusTransition(row.status, status);
      if (status === 'SCHEDULED') {
        const openBooking = (row.bookings || []).some((item: any) => item.status !== 'CANCELLED');
        if (!openBooking) {
          throw new AppError(400, 'Сначала назначьте запись, затем статус «Запланирована».', 'BOOKING_REQUIRED');
        }
      }
      const data: any = { status, version: { increment: 1 } };
      const written = await prisma.serviceRequest.updateMany({
        where: { id: row.id, version: row.version },
        data,
      });
      if (written.count === 0) {
        results.push({ id: row.id, ok: false, error: 'Конфликт версий', code: 'CONFLICT' });
        continue;
      }
      if (status !== row.status) {
        await logStatusChange({
          requestId: row.id,
          actorId: user.id,
          fromStatus: row.status,
          toStatus: status,
        });
        await enqueueOutboxEvent({
          eventType: 'request.updated',
          entityType: 'service_request',
          entityId: row.id,
          payloadJson: { status, source: 'bulk' },
        });
      }
      updated += 1;
      results.push({ id: row.id, ok: true });
    } catch (error) {
      const appError = error instanceof AppError ? error : null;
      results.push({
        id: row.id,
        ok: false,
        error: appError?.message || 'Не удалось обновить заявку',
        code: appError?.code || 'BAD_REQUEST',
      });
    }
  }
  const missing = uniqueIds.filter((id) => !rows.some((row) => row.id === id));
  for (const id of missing) {
    results.push({ id, ok: false, error: 'Заявка не найдена', code: 'NOT_FOUND' });
  }
  publishManagerEvent({ type: 'request.bulk' });
  return { updated, results };
}

export async function bulkAssignToManager(user: any, { ids, managerId }: any) {
  if (user.role !== 'MANAGER' && user.role !== 'ADMINISTRATOR') {
    throw new AppError(403, 'Недостаточно прав для выполнения действия.', 'FORBIDDEN');
  }
  const uniqueIds = Array.from(new Set((ids || []).map((v: any) => String(v)))) as string[];
  if (!uniqueIds.length) throw new AppError(400, 'Нужно передать список заявок', 'BAD_REQUEST');
  const targetId = managerId || user.id;
  if (managerId) {
    const target = await prisma.user.findUnique({
      where: { id: managerId },
      select: { id: true, role: true, blocked: true },
    });
    if (!target || target.blocked || (target.role !== 'MANAGER' && target.role !== 'ADMINISTRATOR')) {
      throw new AppError(400, 'Менеджер не найден', 'BAD_REQUEST');
    }
  }
  const result = await prisma.serviceRequest.updateMany({
    where: { id: { in: uniqueIds } },
    data: { assignedManagerId: targetId, version: { increment: 1 } },
  });
  publishManagerEvent({ type: 'request.bulk' });
  return { updated: result.count };
}
