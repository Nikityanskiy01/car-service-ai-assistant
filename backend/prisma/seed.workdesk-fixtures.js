/**
 * Идемпотентные фикстуры рабочего стола.
 * По умолчанию только печатает план. Запись включается явно:
 *   WORKDESK_FIXTURE_CONFIRM=desk-fixture-only WORKDESK_FIXTURE_APPLY=1
 * Пишет только строки с доменом @desk-fixture.invalid и меткой [workdesk-fixture].
 * Не удаляет и не обновляет чужие записи.
 */
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import bcrypt from 'bcryptjs';
import { PrismaClient } from '@prisma/client';

const MARK = '[workdesk-fixture]';
const EMAIL_DOMAIN = 'desk-fixture.invalid';
const TIME_ZONE = process.env.BUSINESS_TIMEZONE || 'Europe/Moscow';
const REFERENCE = process.env.WORKDESK_FIXTURE_DATE || new Date().toISOString();

const NAMES = ['Иван Петров', 'Анна Соколова', 'Марина Орлова', 'Кирилл Морозов', 'Виктория Лебедева', 'Андрей Смирнов', 'Наталья Павлова', 'Сергей Волков', 'Елена Морозова', 'Алексей Смирнов', 'Ольга Кузнецова', 'Павел Егоров', 'Дарья Козлова', 'Игорь Белов', 'Светлана Новикова', 'Роман Федоров', 'Юлия Васильева', 'Никита Орлов', 'Татьяна Соловьева', 'Михаил Зайцев', 'Алина Крылова', 'Денис Макаров', 'Полина Никитина', 'Артем Соколов', 'Ксения Белова', 'Владимир Попов', 'Ирина Медведева', 'Глеб Комаров', 'Вера Алексеева', 'Станислав Виноградов', 'Людмила Семенова', 'Егор Павлов', 'Мария Филиппова', 'Константин Борисов', 'Алина Громова', 'Тимур Савельев', 'Оксана Романова', 'Ярослав Титов', 'Нина Казакова', 'Федор Миронов'];
const MAKES = [['Toyota', 'Camry'], ['Hyundai', 'Solaris'], ['Kia', 'Rio'], ['Volkswagen', 'Tiguan'], ['Skoda', 'Octavia'], ['BMW', 'X5'], ['Ford', 'Focus'], ['Mazda', '3'], ['Renault', 'Duster'], ['Lada', 'Vesta']];
const SYMPTOMS = ['Стук в подвеске на неровностях', 'Двигатель троит на холодную', 'Вибрация при торможении', 'Течь антифриза', 'Не включается кондиционер', 'Горит лампа давления масла'];
const PURPOSES = ['Диагностика подвески', 'Компьютерная диагностика', 'Замена колодок', 'Обслуживание кондиционера', 'Проверка системы охлаждения', 'Плановое ТО'];
const GUESTS = new Set([2, 5, 8, 15, 22, 28, 36, 44, 52, 58, 66, 70, 73, 76, 79]);

function fid(tag, n) {
  const tags = { user: 'f1', vehicle: 'f2', session: 'f3', request: 'f4', booking: 'f5', contact: 'f6', message: 'f7', follow: 'f8', doc: 'f9', record: 'fa', feedback: 'fb', job: 'fc', conn: 'fd' };
  const head = (tags[tag] || 'fe').padEnd(8, '0');
  return `${head}-0000-4000-8000-${n.toString(16).padStart(12, '0')}`;
}

function dayStamp(offset, hour, minute) {
  const base = new Date(REFERENCE);
  const ymd = new Intl.DateTimeFormat('en-CA', { timeZone: TIME_ZONE, year: 'numeric', month: '2-digit', day: '2-digit' }).format(base);
  const [year, month, day] = ymd.split('-').map(Number);
  const utc = new Date(Date.UTC(year, month - 1, day + offset, hour - 3, minute, 0));
  return utc;
}

function requestCreatedAt(index, status) {
  if (status === 'NEW' && index < 4) return new Date(Date.now() - (8 + index * 3) * 60_000);
  if (status === 'NEW') return new Date(Date.now() - (3 + index) * 3600_000);
  return dayStamp(-(4 + (index % 36)), 10 + (index % 6), index % 50);
}

function firstResponseAt(index, status, createdAt) {
  if (status === 'NEW') return null;
  if (status === 'IN_PROGRESS' && index % 7 === 0) return null;
  if (status === 'CANCELLED' && index % 2 === 0) return null;
  return new Date(createdAt.getTime() + 20 * 60_000);
}

function plan() {
  return {
    customers: 40,
    guests: 15,
    vehicles: 65,
    advisors: 3,
    consultations: 100,
    requests: { total: 80, NEW: 12, IN_PROGRESS: 20, SCHEDULED: 18, COMPLETED: 25, CANCELLED: 5 },
    appointments: 45,
    today: 6,
    tomorrow: 4,
    contacts: 20,
    conversations: 25,
    messages: 150,
    documents: 45,
    serviceRecords: 35,
    evaluations: 30,
    reference: REFERENCE,
    timeZone: TIME_ZONE,
  };
}

function assertSafeTarget() {
  if (process.env.WORKDESK_FIXTURE_CONFIRM !== 'desk-fixture-only') {
    throw new Error('Нужно WORKDESK_FIXTURE_CONFIRM=desk-fixture-only');
  }
  const target = process.env.WORKDESK_FIXTURE_TARGET;
  if (target !== 'isolated' && target !== 'demo') {
    throw new Error('Нужно WORKDESK_FIXTURE_TARGET=isolated или demo');
  }
}

async function apply() {
  assertSafeTarget();
  const prisma = new PrismaClient();
  const passwordHash = await bcrypt.hash(crypto.randomBytes(24).toString('hex'), 12);
  const statuses = [
    ...Array(12).fill('NEW'),
    ...Array(20).fill('IN_PROGRESS'),
    ...Array(18).fill('SCHEDULED'),
    ...Array(25).fill('COMPLETED'),
    ...Array(5).fill('CANCELLED'),
  ];
  const demoManager = await prisma.user.findUnique({
    where: { email: process.env.DEMO_MANAGER_EMAIL || 'manager@example.local' },
    select: { id: true },
  });
  const advisors = [];
  for (let i = 0; i < 3; i += 1) {
    const email = `advisor-${i + 1}@${EMAIL_DOMAIN}`;
    const id = fid('user', i + 1);
    const existing = await prisma.user.findUnique({ where: { id } });
    if (existing && !existing.email.endsWith(`@${EMAIL_DOMAIN}`)) {
      throw new Error(`Идентификатор ${id} занят не фикстурой`);
    }
    advisors.push(await prisma.user.upsert({
      where: { id },
      update: { fullName: `Советник ${i + 1}`, email },
      create: {
        id,
        email,
        passwordHash,
        fullName: `Советник ${i + 1}`,
        phone: `+7000000100${i}`,
        role: 'MANAGER',
        emailVerifiedAt: dayStamp(0, 9, 0),
      },
    }));
  }
  const clients = [];
  for (let i = 0; i < 40; i += 1) {
    const id = fid('user', 100 + i);
    const email = `client-${i + 1}@${EMAIL_DOMAIN}`;
    clients.push(await prisma.user.upsert({
      where: { id },
      update: { fullName: NAMES[i % NAMES.length], email },
      create: {
        id,
        email,
        passwordHash,
        fullName: NAMES[i % NAMES.length],
        phone: `+70000002${String(i).padStart(3, '0')}`,
        role: 'CLIENT',
        emailVerifiedAt: dayStamp(-30, 10, 0),
      },
    }));
  }
  const vehicles = [];
  for (let i = 0; i < 65; i += 1) {
    const owner = clients[i % clients.length];
    const [make, model] = MAKES[i % MAKES.length];
    const id = fid('vehicle', i + 1);
    vehicles.push(await prisma.clientVehicle.upsert({
      where: { id },
      update: { make, model, notes: null },
      create: {
        id,
        clientId: owner.id,
        make,
        model,
        year: 2014 + (i % 10),
        currentMileageKm: 40000 + i * 1700,
        licensePlate: `А${String(100 + i).slice(-3)}АА77`,
        source: 'manual',
        notes: null,
      },
    }));
  }
  const requests = [];
  for (let i = 0; i < 80; i += 1) {
    const status = statuses[i];
    const guest = GUESTS.has(i);
    const client = guest ? null : clients[i % clients.length];
    const vehicle = guest ? null : vehicles[i % vehicles.length];
    const sessionId = fid('session', i + 1);
    const manual = i % 17 === 0;
    const urgency = ['high', 'medium', 'low', 'critical'][i % 4];
    const flowState = manual
      ? { stage: 'COMPLETED', source: 'manual_intake', diagnosis: { status: 'NOT_APPLICABLE', analysis_available: false } }
      : { stage: 'COMPLETED', source: 'ai', diagnosis: { urgency, status: 'READY', confidence: 0.62 } };
    const sessionAt = requestCreatedAt(i, status);
    await prisma.consultationSession.upsert({
      where: { id: sessionId },
      update: {
        status: 'COMPLETED',
        clientId: client?.id || null,
        vehicleId: vehicle?.id || null,
        guestName: guest ? `Гость ${i + 1}` : null,
        guestPhone: guest ? `+70000003${String(i).padStart(3, '0')}` : null,
        flowState,
        createdAt: sessionAt,
      },
      create: {
        id: sessionId,
        clientId: client?.id || null,
        vehicleId: vehicle?.id || null,
        guestName: guest ? `Гость ${i + 1}` : null,
        guestPhone: guest ? `+70000003${String(i).padStart(3, '0')}` : null,
        status: 'COMPLETED',
        progressPercent: 100,
        flowState,
        createdAt: sessionAt,
      },
    });
    const advisor = i % 4 === 0 && demoManager ? { id: demoManager.id } : advisors[i % advisors.length];
    const createdAt = requestCreatedAt(i, status);
    const id = fid('request', i + 1);
    const assignedManagerId = i % 6 === 0 ? null : advisor.id;
    const responseAt = firstResponseAt(i, status, createdAt);
    requests.push(await prisma.serviceRequest.upsert({
      where: { id },
      update: {
        status,
        staffNote: MARK,
        clientId: client?.id || null,
        vehicleId: vehicle?.id || null,
        guestName: guest ? `Гость ${i + 1}` : null,
        guestPhone: guest ? `+70000003${String(i).padStart(3, '0')}` : null,
        snapshotMake: vehicle ? MAKES[i % MAKES.length][0] : null,
        snapshotModel: vehicle ? MAKES[i % MAKES.length][1] : null,
        assignedManagerId,
        firstResponseAt: responseAt,
        createdAt,
        snapshotSymptoms: SYMPTOMS[i % SYMPTOMS.length],
      },
      create: {
        id,
        clientId: client?.id || null,
        vehicleId: vehicle?.id || null,
        guestName: guest ? `Гость ${i + 1}` : null,
        guestPhone: guest ? `+70000003${String(i).padStart(3, '0')}` : null,
        consultationSessionId: sessionId,
        status,
        snapshotMake: vehicle ? MAKES[i % MAKES.length][0] : null,
        snapshotModel: vehicle ? MAKES[i % MAKES.length][1] : null,
        snapshotSymptoms: SYMPTOMS[i % SYMPTOMS.length],
        assignedManagerId,
        firstResponseAt: responseAt,
        staffNote: MARK,
        createdAt,
      },
    }));
  }
  for (let i = 0; i < 20; i += 1) {
    await prisma.consultationSession.upsert({
      where: { id: fid('session', 200 + i) },
      update: {},
      create: {
        id: fid('session', 200 + i),
        clientId: clients[i].id,
        vehicleId: vehicles[i].id,
        status: 'COMPLETED',
        progressPercent: 100,
        flowState: { stage: 'COMPLETED', source: 'ai', diagnosis: { urgency: 'low', status: 'READY' } },
        createdAt: dayStamp(-2, 15, i),
      },
    });
  }
  let messageCount = 0;
  for (let i = 0; i < 25; i += 1) {
    for (let m = 0; m < 4; m += 1) {
      await prisma.message.upsert({
        where: { id: fid('message', messageCount + 1) },
        update: {},
        create: {
          id: fid('message', messageCount + 1),
          sessionId: fid('session', i + 1),
          sender: m % 2 === 0 ? 'USER' : 'ASSISTANT',
          content: m % 2 === 0 ? SYMPTOMS[i % SYMPTOMS.length] : 'По описанию нужна очная диагностика.',
          createdAt: dayStamp(-(1 + (i % 6)), 10, m * 7),
        },
      });
      messageCount += 1;
    }
  }
  let follow = 0;
  for (let i = 0; i < requests.length && follow < 50; i += 1) {
    const request = requests[i];
    if (!request.clientId) continue;
    follow += 1;
    const createdAt = follow <= 8 ? new Date(Date.now() - follow * 20 * 60_000) : dayStamp(-(follow % 12), 11, follow % 50);
    await prisma.requestFollowUpMessage.upsert({
      where: { id: fid('follow', follow) },
      update: { createdAt, body: follow % 2 === 0 ? 'Можно записаться на завтра?' : 'Добрый день, подскажите, когда можно приехать.' },
      create: {
        id: fid('follow', follow),
        requestId: request.id,
        authorId: request.clientId,
        body: follow % 2 === 0 ? 'Можно записаться на завтра?' : 'Добрый день, подскажите, когда можно приехать.',
        createdAt,
      },
    });
    messageCount += 1;
  }
  for (let i = 0; i < 45; i += 1) {
    const today = i < 6;
    const tomorrow = i >= 6 && i < 10;
    const offset = today ? 0 : tomorrow ? 1 : 2 + (i % 10);
    const request = requests[20 + (i % 40)];
    const preferredAt = dayStamp(offset, today ? 9 + i : 10 + (i % 6), (i % 4) * 15);
    const notes = PURPOSES[i % PURPOSES.length];
    await prisma.serviceBooking.upsert({
      where: { id: fid('booking', i + 1) },
      update: {
        notes,
        preferredAt,
        clientId: request.clientId,
        vehicleId: request.vehicleId,
        guestName: request.guestName,
        guestPhone: request.guestPhone,
        status: i % 11 === 0 ? 'CANCELLED' : today && i < 2 ? 'CONFIRMED' : 'PENDING',
      },
      create: {
        id: fid('booking', i + 1),
        clientId: request.clientId,
        vehicleId: request.vehicleId,
        guestName: request.guestName,
        guestPhone: request.guestPhone,
        serviceRequestId: i % 4 === 0 ? null : request.id,
        preferredAt,
        status: i % 11 === 0 ? 'CANCELLED' : today && i < 2 ? 'CONFIRMED' : 'PENDING',
        notes,
      },
    });
  }
  for (let i = 0; i < 20; i += 1) {
    const status = i < 8 ? 'NEW' : i < 12 ? 'IN_PROGRESS' : 'CONVERTED';
    const processedAt = i >= 12 ? dayStamp(i < 15 ? 0 : -2, 14, i) : i >= 8 ? dayStamp(-1, 12, i) : null;
    await prisma.contactSubmission.upsert({
      where: { id: fid('contact', i + 1) },
      update: { status, processedAt, convertedRequestId: i >= 12 ? requests[i].id : null },
      create: {
        id: fid('contact', i + 1),
        fullName: `Гость сайта ${i + 1}`,
        phone: `+70000004${String(i).padStart(3, '0')}`,
        message: SYMPTOMS[i % SYMPTOMS.length],
        source: 'contact_form',
        status,
        convertedRequestId: i >= 12 ? requests[i].id : null,
        processedAt,
        createdAt: dayStamp(i < 3 ? 0 : -5, 13, i),
      },
    });
  }
  const completed = requests.filter((row) => row.status === 'COMPLETED');
  await prisma.consultationFeedback.deleteMany({
    where: { id: { in: Array.from({ length: 30 }, (_, index) => fid('feedback', index + 1)) } },
  });
  const evaluatedSessions = requests
    .map((row, index) => ({ id: row.consultationSessionId, manual: index % 17 === 0 }))
    .filter((row) => row.id && !row.manual)
    .slice(0, 30);
  for (let i = 0; i < evaluatedSessions.length; i += 1) {
    await prisma.consultationFeedback.upsert({
      where: { id: fid('feedback', i + 1) },
      update: {},
      create: {
        id: fid('feedback', i + 1),
        sessionId: evaluatedSessions[i].id,
        managerId: advisors[0].id,
        verdict: ['CORRECT', 'PARTIAL', 'INCORRECT'][i % 3],
        actualCause: 'Подтверждено осмотром',
        worksDone: 'Диагностика и замена расходника',
        repairAmountMinor: 450000 + i * 1000,
      },
    });
  }
  for (let i = 0; i < 35; i += 1) {
    const vehicle = vehicles[i];
    await prisma.vehicleServiceRecord.upsert({
      where: { id: fid('record', i + 1) },
      update: {},
      create: {
        id: fid('record', i + 1),
        vehicleId: vehicle.id,
        clientId: vehicle.clientId,
        performedAt: dayStamp(-20, 12, 0),
        mileageKm: 50000 + i * 100,
        title: 'Плановое обслуживание',
        category: 'maintenance',
        worksDone: 'Замена масла и фильтра',
        amountMinor: 350000,
        source: 'client_manual',
        serviceRequestId: completed[i % completed.length]?.id || null,
      },
    });
  }
  const uploadRoot = process.env.COMPLETION_DOCUMENT_UPLOAD_DIR || path.join(process.cwd(), 'data', 'uploads', 'completion-documents');
  const pdf = Buffer.from('%PDF-1.1\n1 0 obj<</Type/Catalog/Pages 2 0 R>>endobj\ntrailer<</Root 1 0 R>>\n%%EOF\n');
  for (let i = 0; i < 45; i += 1) {
    const id = fid('doc', i + 1);
    const storageKey = path.join(id.slice(0, 2), id);
    if (process.env.WORKDESK_FIXTURE_TARGET === 'isolated' || process.env.WORKDESK_FIXTURE_WRITE_FILES === '1') {
      await fs.promises.mkdir(path.join(uploadRoot, id.slice(0, 2)), { recursive: true });
      await fs.promises.writeFile(path.join(uploadRoot, storageKey), pdf);
    }
    await prisma.serviceRequestCompletionDocument.upsert({
      where: { id },
      update: {},
      create: {
        id,
        requestId: completed[i % completed.length].id,
        kind: 'WORK_ORDER',
        label: 'Заказ-наряд, фикстура',
        originalName: 'fixture-work-order.pdf',
        mimeType: 'application/pdf',
        sizeBytes: pdf.length,
        storageKey,
        uploadedById: advisors[0].id,
      },
    });
  }
  const connectionId = fid('conn', 1);
  await prisma.integrationConnection.upsert({
    where: { id: connectionId },
    update: { enabled: false, name: 'Фикстура, внешний вызов не выполняется' },
    create: {
      id: connectionId,
      name: 'Фикстура, внешний вызов не выполняется',
      provider: 'GENERIC_REST',
      enabled: false,
      status: 'REQUIRES_SETUP',
    },
  });
  await prisma.integrationJob.upsert({
    where: { id: fid('job', 1) },
    update: { status: 'FAILED', lastErrorMessage: `${MARK} внешний вызов не выполнялся` },
    create: {
      id: fid('job', 1),
      connectionId,
      eventType: 'request.updated',
      entityType: 'service_request',
      entityId: requests[0].id,
      idempotencyKey: 'workdesk-fixture-failed-old',
      status: 'FAILED',
      lastErrorCode: 'FIXTURE',
      lastErrorMessage: `${MARK} внешний вызов не выполнялся`,
    },
  });
  await prisma.$executeRawUnsafe(
    `UPDATE integration_jobs SET created_at = NOW() - INTERVAL '3 days', updated_at = NOW() - INTERVAL '3 days' WHERE id = $1`,
    fid('job', 1),
  );
  const written = {
    customers: await prisma.user.count({ where: { email: { endsWith: `@${EMAIL_DOMAIN}` }, role: 'CLIENT' } }),
    advisors: await prisma.user.count({ where: { email: { endsWith: `@${EMAIL_DOMAIN}` }, role: 'MANAGER' } }),
    vehicles: await prisma.clientVehicle.count({ where: { id: { in: Array.from({ length: 65 }, (_, i) => fid('vehicle', i + 1)) } } }),
    requests: await prisma.serviceRequest.count({ where: { staffNote: MARK } }),
    appointments: await prisma.serviceBooking.count({ where: { id: { in: Array.from({ length: 45 }, (_, i) => fid('booking', i + 1)) } } }),
    contacts: await prisma.contactSubmission.count({ where: { id: { in: Array.from({ length: 20 }, (_, i) => fid('contact', i + 1)) } } }),
    messages: messageCount,
    documents: await prisma.serviceRequestCompletionDocument.count({ where: { label: 'Заказ-наряд, фикстура' } }),
    serviceRecords: await prisma.vehicleServiceRecord.count({ where: { id: { in: Array.from({ length: 35 }, (_, i) => fid('record', i + 1)) } } }),
    evaluations: await prisma.consultationFeedback.count({ where: { id: { in: Array.from({ length: 30 }, (_, i) => fid('feedback', i + 1)) } } }),
  };
  await prisma.$disconnect();
  return written;
}

const summary = plan();
if (process.env.WORKDESK_FIXTURE_APPLY !== '1') {
  console.log(JSON.stringify({ mode: 'dry-run', ...summary }, null, 2));
  process.exit(0);
}

apply()
  .then((written) => {
    console.log(JSON.stringify({ mode: 'applied', planned: summary, written }, null, 2));
  })
  .catch((error) => {
    console.error(error instanceof Error ? error.message : error);
    process.exit(1);
  });
