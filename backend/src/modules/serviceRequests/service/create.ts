import { apiMessages } from '../../../config/apiMessages.js';
import prisma from '../../../lib/prisma.js';
import { AppError } from '../../../lib/errors.js';
import { isValidPhoneDigits, normalizePhone } from '../../contact/contact.service.js';
import { isExtractedComplete } from '../../../lib/consultationProgress.js';
import { notifyNewServiceRequest } from '../../notifications/telegram.service.js';
import { enqueueOutboxEvent } from '../../integrations/integrations.service.js';
import { findOrCreateVehicleForClient } from '../../vehicles/vehicles.service.js';
import { findFullServiceRequest } from './helpers.js';
import { publishManagerEvent } from '../../../lib/liveEvents.js';
import { notifyOperationalManagers } from '../../notifications/staffNotify.service.js';

export async function createFromSession(sessionId: any, user: any) {
  const session = await prisma.consultationSession.findUnique({
    where: { id: sessionId },
    include: { extracted: true, serviceRequest: true },
  });
  if (!session) throw new AppError(404, 'Сессия не найдена.', 'NOT_FOUND');
  if (session.clientId !== user.id) throw new AppError(403, 'Недостаточно прав для выполнения действия.', 'FORBIDDEN');
  if (session.serviceRequest) throw new AppError(409, 'Заявка уже создана.', 'CONFLICT');
  if (!isExtractedComplete(session.extracted)) {
    throw new AppError(400, apiMessages.serviceRequest.incompleteConsultation, 'INCOMPLETE');
  }

  const ext = session.extracted;
  const vehicle = await findOrCreateVehicleForClient(user.id, {
    make: ext!.make,
    model: ext!.model,
    year: ext!.year,
  });
  const vehicleId = session.vehicleId || vehicle?.id || null;

  const sr = await prisma.$transaction(async (tx) => {
    if (vehicleId && !session.vehicleId) {
      await tx.consultationSession.update({
        where: { id: sessionId },
        data: { vehicleId },
      });
    }
    const created = await tx.serviceRequest.create({
      data: {
        clientId: user.id,
        consultationSessionId: sessionId,
        vehicleId,
        status: 'NEW',
        version: 1,
        snapshotMake: ext!.make,
        snapshotModel: ext!.model,
        snapshotSymptoms: ext!.symptoms,
      },
    });
    await tx.consultationSession.update({
      where: { id: sessionId },
      data: { status: 'COMPLETED', progressPercent: 100 },
    });
    return created;
  });

  const full = await findFullServiceRequest(sr.id);
  await enqueueOutboxEvent({
    eventType: 'request.created',
    entityType: 'service_request',
    entityId: sr.id,
    payloadJson: { source: 'consultation', actor: 'client' },
  });
  await notifyNewServiceRequest(full);
  publishManagerEvent({ type: 'request.created', requestId: sr.id });
  await notifyOperationalManagers({
    kind: 'NEW_REQUEST',
    title: 'Новая заявка',
    body: [full?.snapshotMake, full?.snapshotModel, full?.client?.fullName || full?.guestName].filter(Boolean).join(' ') || 'Новая заявка',
    href: `/dashboard/manager/requests/${sr.id}`,
    dedupeKey: `staff-new-request:${sr.id}`,
  });
  return full;
}

export async function createFromGuestSession(sessionId: any, actor: any, { fullName, phone, email }: any = {}) {
  if (!actor || actor.kind !== 'guest') throw new AppError(403, 'Недостаточно прав для выполнения действия.', 'FORBIDDEN');

  const session = await prisma.consultationSession.findUnique({
    where: { id: sessionId },
    include: { extracted: true, serviceRequest: true },
  });
  if (!session) throw new AppError(404, 'Сессия не найдена.', 'NOT_FOUND');
  if (session.clientId != null) throw new AppError(409, 'Сессия уже привязана к аккаунту.', 'CONFLICT');
  if (session.serviceRequest) throw new AppError(409, 'Заявка уже создана.', 'CONFLICT');
  if (!isExtractedComplete(session.extracted)) {
    throw new AppError(400, apiMessages.serviceRequest.incompleteConsultation, 'INCOMPLETE');
  }
  const name = String(fullName || '').trim();
  const phRaw = String(phone || '').trim();
  if (!name || !phRaw) throw new AppError(400, apiMessages.serviceRequest.guestNamePhoneRequired, 'BAD_REQUEST');
  const phDigits = normalizePhone(phRaw);
  if (!isValidPhoneDigits(phDigits)) {
    throw new AppError(400, 'Укажите корректный номер телефона', 'BAD_REQUEST');
  }

  const ext = session.extracted;
  const sr = await prisma.$transaction(async (tx) => {
    const created = await tx.serviceRequest.create({
      data: {
        clientId: null,
        guestName: name.slice(0, 120),
        guestPhone: phDigits.slice(0, 40),
        guestEmail: email ? String(email).slice(0, 120) : null,
        consultationSessionId: sessionId,
        status: 'NEW',
        version: 1,
        snapshotMake: ext!.make,
        snapshotModel: ext!.model,
        snapshotSymptoms: ext!.symptoms,
      },
    });
    await tx.consultationSession.update({
      where: { id: sessionId },
      data: { status: 'COMPLETED', progressPercent: 100, guestName: name, guestPhone: phDigits },
    });
    return created;
  });

  const full = await findFullServiceRequest(sr.id);
  await enqueueOutboxEvent({
    eventType: 'request.created',
    entityType: 'service_request',
    entityId: sr.id,
    payloadJson: { source: 'consultation', actor: 'guest' },
  });
  await notifyNewServiceRequest(full);
  publishManagerEvent({ type: 'request.created', requestId: sr.id });
  await notifyOperationalManagers({
    kind: 'NEW_REQUEST',
    title: 'Новая заявка',
    body: [full?.snapshotMake, full?.snapshotModel, full?.guestName].filter(Boolean).join(' ') || 'Гостевая заявка',
    href: `/dashboard/manager/requests/${sr.id}`,
    dedupeKey: `staff-new-request:${sr.id}`,
  });
  return full;
}

export async function createManualIntake(
  user: any,
  input: {
    clientId?: string | null;
    guestName?: string | null;
    guestPhone?: string | null;
    guestEmail?: string | null;
    vehicleId?: string | null;
    make?: string | null;
    model?: string | null;
    year?: number | null;
    symptoms: string;
    staffNote?: string | null;
    source?: string | null;
  },
) {
  if (user.role !== 'MANAGER' && user.role !== 'ADMINISTRATOR') {
    throw new AppError(403, 'Недостаточно прав для выполнения действия.', 'FORBIDDEN');
  }
  const symptoms = String(input.symptoms || '').trim();
  if (symptoms.length < 3) throw new AppError(400, 'Опишите обращение клиента', 'BAD_REQUEST');

  let client: { id: string; fullName: string; phone: string; email: string } | null = null;
  if (input.clientId) {
    client = await prisma.user.findFirst({
      where: { id: input.clientId, role: 'CLIENT', blocked: false },
      select: { id: true, fullName: true, phone: true, email: true },
    });
    if (!client) throw new AppError(404, 'Клиент не найден', 'NOT_FOUND');
  }

  const guestName = client ? null : String(input.guestName || '').trim().slice(0, 120);
  const guestPhone = client ? null : normalizePhone(input.guestPhone || '');
  if (!client && (!guestName || !isValidPhoneDigits(guestPhone))) {
    throw new AppError(400, 'Укажите клиента из базы или имя и телефон', 'BAD_REQUEST');
  }

  let vehicleId = input.vehicleId || null;
  if (vehicleId) {
    if (!client) throw new AppError(400, 'Автомобиль можно выбрать только у клиента с кабинетом', 'BAD_REQUEST');
    const vehicle = await prisma.clientVehicle.findFirst({
      where: { id: vehicleId, clientId: client.id },
      select: { id: true, make: true, model: true, year: true },
    });
    if (!vehicle) throw new AppError(400, 'Автомобиль не найден в гараже клиента', 'BAD_REQUEST');
    input.make = input.make || vehicle.make;
    input.model = input.model || vehicle.model;
    input.year = input.year ?? vehicle.year;
  }

  const source = input.source === 'walk_in' ? 'walk_in' : 'phone';
  const sr = await prisma.$transaction(async (tx) => {
    const session = await tx.consultationSession.create({
      data: {
        clientId: client?.id || null,
        vehicleId,
        status: 'COMPLETED',
        progressPercent: 100,
        guestName,
        guestPhone,
        flowState: {
          stage: 'COMPLETED',
          source: 'manual_intake',
          intakeChannel: source,
          diagnosis: {
            analysis_available: false,
            status: 'NOT_APPLICABLE',
            summary: null,
            confidence: null,
          },
        },
      },
    });
    await tx.extractedDiagnosticData.create({
      data: {
        sessionId: session.id,
        make: input.make ? String(input.make).slice(0, 80) : null,
        model: input.model ? String(input.model).slice(0, 80) : null,
        year: input.year ?? null,
        symptoms: symptoms.slice(0, 4000),
      },
    });
    return tx.serviceRequest.create({
      data: {
        clientId: client?.id || null,
        vehicleId,
        guestName,
        guestPhone,
        guestEmail: client ? null : input.guestEmail ? String(input.guestEmail).slice(0, 120) : null,
        consultationSessionId: session.id,
        status: 'IN_PROGRESS',
        version: 1,
        snapshotMake: input.make ? String(input.make).slice(0, 80) : null,
        snapshotModel: input.model ? String(input.model).slice(0, 80) : null,
        snapshotSymptoms: symptoms.slice(0, 2000),
        assignedManagerId: user.id,
        firstResponseAt: new Date(),
        staffNote: input.staffNote ? String(input.staffNote).slice(0, 4000) : null,
      },
    });
  });

  const full = await findFullServiceRequest(sr.id);
  await enqueueOutboxEvent({
    eventType: 'request.created',
    entityType: 'service_request',
    entityId: sr.id,
    payloadJson: { source: 'manual_intake', channel: source },
  });
  publishManagerEvent({ type: 'request.created', requestId: sr.id });
  return full;
}
