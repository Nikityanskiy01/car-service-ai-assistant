import { managerZonePaths, type ManagerZonePaths } from '../config/managerPaths';
import { formatRequestNumber, SERVICE_REQUEST_STATUS_LABELS } from './labels';
import { FEEDBACK_PENDING_HOURS, STALE_HOURS } from './requestStatus';
import type { ContactSubmission, ServiceBooking } from '../types/dashboard';
import type { ConsultationDiagnosis, ServiceRequest, ServiceRequestDetail, ServiceRequestStatus } from '../types/serviceRequest';

const EXTRACTED_FIELD_LABELS: Record<string, string> = {
  make: 'Марка',
  model: 'Модель',
  year: 'Год',
  mileage: 'Пробег',
  symptoms: 'Симптомы',
  problemConditions: 'Условия проявления',
  problem_conditions: 'Условия проявления',
  obdCodes: 'Коды OBD-II',
  obd_codes: 'Коды OBD-II',
};

const HIDDEN_EXTRACTED_KEYS = new Set([
  'sessionId',
  'session_id',
  'id',
  'createdAt',
  'updatedAt',
  'created_at',
  'updated_at',
]);

export function formatMileageKm(value: unknown): string {
  const numeric = Number(value);
  if (!Number.isFinite(numeric)) return String(value ?? '');
  return `${numeric.toLocaleString('ru-RU')} км`;
}

export function formatExtractedFields(
  extracted?: Record<string, unknown> | null,
  options?: { omit?: string[] },
) {
  if (!extracted) return [];
  const omit = new Set([...(options?.omit ?? []), ...HIDDEN_EXTRACTED_KEYS]);
  return Object.entries(extracted)
    .filter(([key, value]) => {
      if (omit.has(key) || !EXTRACTED_FIELD_LABELS[key]) return false;
      if (value == null || value === '') return false;
      if (typeof value === 'object') return false;
      return true;
    })
    .map(([key, value]) => ({
      key,
      label: EXTRACTED_FIELD_LABELS[key],
      value: key === 'mileage' ? formatMileageKm(value) : String(value),
    }));
}

type SessionLike = {
  diagnosis?: ConsultationDiagnosis | null;
  flowState?: unknown;
  extracted?: Record<string, unknown> | null;
  feedback?: { id?: string; verdict?: string } | null;
  confidencePercent?: number | null;
};

export function getSessionDiagnosis(session?: SessionLike | null): ConsultationDiagnosis | null {
  if (!session) return null;
  if (session.diagnosis) return session.diagnosis;
  const flowState = session.flowState as { diagnosis?: ConsultationDiagnosis } | null | undefined;
  return flowState?.diagnosis ?? null;
}

export function getRequestConfidence(session?: SessionLike | null): number | null {
  const diagnosis = getSessionDiagnosis(session);
  if (typeof diagnosis?.confidence === 'number') {
    return Math.round(diagnosis.confidence * 100);
  }
  if (typeof session?.confidencePercent === 'number') {
    return session.confidencePercent;
  }
  return null;
}

export function getRequestUrgency(session?: SessionLike | null): string | null {
  const diagnosis = getSessionDiagnosis(session) as (ConsultationDiagnosis & {
    analysis_available?: boolean;
    status?: string;
  }) | null;
  if (!diagnosis) return null;
  if (diagnosis.analysis_available === false) return null;
  if (diagnosis.status === 'NOT_APPLICABLE' || diagnosis.status === 'MANUAL_REVIEW_REQUIRED') return null;
  return diagnosis.urgency ?? null;
}

export function formatRelativeTime(dateIso: string) {
  const diffMs = Date.now() - new Date(dateIso).getTime();
  const minutes = Math.floor(diffMs / 60000);
  if (minutes < 1) return 'только что';
  if (minutes < 60) return `${minutes} мин назад`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours} ч назад`;
  const days = Math.floor(hours / 24);
  return `${days} дн назад`;
}

export function requestNeedsFeedback(request: ServiceRequest, minHours = FEEDBACK_PENDING_HOURS) {
  if (!['IN_PROGRESS', 'SCHEDULED', 'COMPLETED'].includes(request.status)) return false;
  const session = request.consultationSession;
  if (!session || session.feedback?.id) return false;
  const source = (session.flowState as { source?: string } | null | undefined)?.source;
  if (source === 'manual_intake' || source === 'contact_form') return false;
  if (minHours > 0) {
    const hours = (Date.now() - new Date(request.createdAt).getTime()) / 3600000;
    if (hours < minHours) return false;
  }
  return true;
}

export function attentionScore(item: Pick<AttentionItem, 'kind' | 'urgency' | 'status' | 'historical'>): number {
  const urgency = String(item.urgency || '').toLowerCase();
  let score = 0;
  if (urgency === 'critical') score += 500;
  else if (urgency === 'high') score += 400;
  if (item.kind === 'sla') score += 200;
  if (item.status === 'NEW' && item.kind !== 'contact') score += 80;
  if (item.kind === 'stale') score += 40;
  if (item.kind === 'contact') score += 10;
  if (item.historical && urgency !== 'critical' && urgency !== 'high') score -= 100;
  return score;
}

export function matchesOwner(
  item: Pick<AttentionItem, 'assigneeId'>,
  filter: 'all' | 'mine' | 'unassigned',
  managerId?: string,
) {
  if (filter === 'mine') return Boolean(managerId) && item.assigneeId === managerId;
  if (filter === 'unassigned') return !item.assigneeId;
  return true;
}

export function urgencyScore(urgency?: string | null) {
  const key = String(urgency || '').toLowerCase();
  if (key === 'critical') return 100;
  if (key === 'high') return 70;
  if (key === 'medium') return 40;
  return 10;
}

export type AttentionKind = 'sla' | 'request' | 'stale' | 'feedback' | 'booking' | 'contact';

export type AttentionItem = {
  id: string;
  title: string;
  reason: string;
  meta?: string;
  to: string;
  phone?: string;
  urgency?: string | null;
  priority: number;
  kind: AttentionKind;
  isGuest?: boolean;
  requestId?: string;
  bookingId?: string;
  version?: number;
  status?: ServiceRequest['status'];
  customer?: string;
  vehicle?: string;
  assignee?: string;
  assigneeId?: string;
  historical?: boolean;
  contactId?: string;
  sourceLabel?: string;
  complaint?: string;
  waitLabel?: string;
  timeDetail?: string;
  marker?: string;
  createdLabel?: string;
};

const CLOSED_STATUSES = new Set(['COMPLETED', 'CANCELLED']);

export function requestSourceLabel(
  session?: { flowState?: unknown } | null,
  clientId?: string | null,
) {
  const source = (session?.flowState as { source?: string } | null | undefined)?.source;
  if (source === 'manual_intake') return 'Приём без ИИ';
  if (source === 'contact_form') return 'Форма сайта';
  if (source === 'ai') return 'Консультация ИИ';
  if (clientId) return 'Личный кабинет';
  return 'Гость с сайта';
}

export function formatElapsed(iso: string, now = Date.now()) {
  const start = new Date(iso).getTime();
  if (Number.isNaN(start)) return '';
  const ms = Math.max(0, now - start);
  const minutes = Math.floor(ms / 60000);
  if (minutes < 60) return `${Math.max(1, minutes)} мин`;
  const hours = Math.floor(minutes / 60);
  if (hours < 48) return `${hours} ч`;
  const days = Math.floor(hours / 24);
  return `${days} дн.`;
}

export function buildAttentionItems(
  requests: ServiceRequest[],
  bookings: ServiceBooking[],
  contacts: ContactSubmission[],
  paths: ManagerZonePaths = managerZonePaths(false),
): { items: AttentionItem[]; total: number } {
  const items: AttentionItem[] = [];
  const now = Date.now();

  for (const request of requests) {
    const session = request.consultationSession;
    const urgency = getRequestUrgency(session);
    const namedCar = `${request.snapshotMake || ''} ${request.snapshotModel || ''}`.trim();
    const client = request.client?.fullName || request.guestName || 'Гость';
    const phone = request.client?.phone || request.guestPhone || undefined;
    const symptoms = (request.snapshotSymptoms || '').trim();
    const reasons: { kind: AttentionKind; reason: string; priority: number }[] = [];

    if (request.slaBreached && !CLOSED_STATUSES.has(request.status)) {
      const ageHours = (now - new Date(request.createdAt).getTime()) / 3600000;
      const historical = ageHours > 48;
      reasons.push({
        kind: 'sla',
        reason: 'Ожидает ответа',
        priority: (historical ? 62 : 95) + urgencyScore(urgency),
      });
    }
    if (request.status === 'NEW') {
      reasons.push({ kind: 'request', reason: 'Ожидает ответа', priority: 80 + urgencyScore(urgency) });
    }
    if (request.status === 'IN_PROGRESS') {
      const hours = (now - new Date(request.updatedAt || request.createdAt).getTime()) / 3600000;
      if (hours > STALE_HOURS) {
        reasons.push({
          kind: 'stale',
          reason: 'Нет активности',
          priority: 60 + urgencyScore(urgency),
        });
      }
    }
    if (requestNeedsFeedback(request)) {
      reasons.push({
        kind: 'feedback',
        reason: 'Нужна оценка ИИ',
        priority: 50 + urgencyScore(urgency),
      });
    }

    if (!reasons.length) continue;
    reasons.sort((a, b) => b.priority - a.priority);
    const top = reasons[0];
    if (!top) continue;
    const ageHours = (now - new Date(request.createdAt).getTime()) / 3600000;
    const safety = urgency === 'critical' || urgency === 'high';
    const inactiveAt = request.updatedAt || request.createdAt;
    const createdAge = formatElapsed(request.createdAt, now);
    const inactiveAge = formatElapsed(inactiveAt, now);
    const unanswered =
      !CLOSED_STATUSES.has(request.status) &&
      !request.firstResponseAt &&
      (request.slaBreached || request.status === 'NEW');
    const inactive = reasons.some((entry) => entry.kind === 'stale');
    const createdStamp = new Date(request.createdAt).toLocaleString('ru-RU');
    const inactiveStamp = new Date(inactiveAt).toLocaleString('ru-RU');
    const waitLabel = unanswered
      ? `Без ответа ${createdAge}`
      : inactive
        ? `Нет активности ${inactiveAge}`
        : `Создана ${createdAge} назад`;
    const timeDetail = unanswered
      ? `Создана ${createdStamp}. Без ответа ${createdAge}.`
      : inactive
        ? `Создана ${createdStamp}. Последняя активность ${inactiveStamp}.`
        : `Создана ${createdStamp}.`;
    const createdLabel =
      unanswered && inactive
        ? `Нет активности ${inactiveAge}`
        : inactive && createdAge !== inactiveAge
          ? `Создана ${createdAge} назад`
          : undefined;
    items.push({
      id: request.id,
      title: `№${formatRequestNumber(request.id)}, ${namedCar || 'без авто'}`,
      customer: client,
      vehicle: namedCar || symptoms || 'Авто не указано',
      assignee: request.assignedManager?.fullName || undefined,
      assigneeId: request.assignedManager?.id,
      historical: ageHours > 48 && !safety,
      reason: top.reason,
      complaint: namedCar ? symptoms : '',
      waitLabel,
      timeDetail,
      createdLabel,
      marker: top.reason,
      meta: symptoms,
      to: `${paths.requests}/${request.id}`,
      phone,
      urgency,
      priority: top.priority,
      kind: top.kind,
      isGuest: !request.clientId,
      requestId: request.id,
      version: request.version,
      status: request.status,
      sourceLabel: requestSourceLabel(session, request.clientId),
    });
  }

  for (const booking of bookings) {
    const diffMin = (new Date(booking.preferredAt).getTime() - now) / 60000;
    if (diffMin > 0 && diffMin < 120) {
      items.push({
        id: `booking-${booking.id}`,
        title: booking.client?.fullName || booking.guestName || 'Запись',
        reason: `Запись через ${Math.round(diffMin)} мин`,
        to: paths.calendar,
        phone: booking.client?.phone || booking.guestPhone || undefined,
        priority: 90 - Math.round(diffMin),
        kind: 'booking',
        bookingId: booking.id,
      });
    }
  }

  for (const contact of contacts.filter((c) => !c.status || c.status === 'NEW')) {
    const created = contact.createdAt || new Date(now).toISOString();
    const ageMin = (now - new Date(created).getTime()) / 60000;
    const message = (contact.message || '').trim();
    items.push({
      id: `contact-${contact.id}`,
      title: message || contact.fullName,
      reason: 'Обращение с сайта',
      vehicle: message || contact.fullName,
      customer: contact.fullName,
      assignee: contact.assignedManager?.fullName || undefined,
      assigneeId: contact.assignedManager?.id,
      status: contact.status === 'IN_PROGRESS' ? 'IN_PROGRESS' : 'NEW',
      sourceLabel: 'Форма сайта',
      complaint: '',
      waitLabel: `Поступило ${formatElapsed(created, now)} назад`,
      timeDetail: `Поступило ${new Date(created).toLocaleString('ru-RU')}.`,
      marker: 'Обращение с сайта',
      historical: false,
      meta: message || contact.phone,
      to: paths.contacts,
      phone: contact.phone,
      priority: 70 - Math.min(ageMin, 30),
      kind: 'contact',
      contactId: contact.id,
    });
  }

  const itemsSorted = items.sort(
    (a, b) => attentionScore(b) - attentionScore(a) || b.priority - a.priority || a.id.localeCompare(b.id),
  );
  return { items: itemsSorted, total: itemsSorted.length };
}

export function buildDiagnosisRecommendations(request: ServiceRequestDetail) {
  const diagnosis = getSessionDiagnosis(request.consultationSession);
  const recommendation = request.consultationSession?.recommendations?.[0];

  if (Array.isArray(diagnosis?.probable_causes) && diagnosis.probable_causes.length) {
    return diagnosis.probable_causes.map((title, index) => ({
      title,
      probabilityPercent:
        index === 0 && typeof diagnosis?.confidence === 'number'
          ? Math.round(diagnosis.confidence * 100)
          : undefined,
    }));
  }

  if (recommendation?.title) {
    return [
      {
        title: recommendation.title,
        probabilityPercent: recommendation.probabilityPercent,
      },
    ];
  }

  return [];
}

export function getIntegrationSummary(
  integrations: { links?: unknown[]; jobs?: Array<{ status: string }> } | null,
) {
  if (!integrations?.links?.length) {
    const failed = integrations?.jobs?.some((job) =>
      ['FAILED', 'RETRYING', 'DEAD_LETTER'].includes(job.status),
    );
    return failed ? 'Ошибка синхронизации' : 'Не передано';
  }
  return 'Синхронизировано';
}

export type RequestHistoryKind = 'created' | 'status' | 'message' | 'feedback' | 'crm' | 'call' | 'note';

const CALL_OUTCOME_LABEL: Record<string, string> = {
  DID_NOT_REACH: 'Не дозвонились',
  AGREED: 'Договорились',
  RESCHEDULE: 'Перенос',
};

export type RequestHistoryEvent = {
  id: string;
  at: string;
  kind: RequestHistoryKind;
  title: string;
  detail?: string;
};

function statusLabel(status: string | null | undefined) {
  if (!status) return 'нет';
  return SERVICE_REQUEST_STATUS_LABELS[status as ServiceRequestStatus] || status;
}

export function formatRuEventCount(count: number) {
  const n = Math.abs(count) % 100;
  const mod10 = n % 10;
  if (n > 10 && n < 20) return `${count} событий`;
  if (mod10 === 1) return `${count} событие`;
  if (mod10 >= 2 && mod10 <= 4) return `${count} события`;
  return `${count} событий`;
}

export function buildRequestHistoryEvents(input: {
  createdAt: string;
  statusHistory: Array<{
    id: string;
    fromStatus: string | null;
    toStatus: string;
    createdAt: string;
    actor?: { fullName?: string | null } | null;
  }>;
  messages: Array<{
    id: string;
    createdAt: string;
    author?: { fullName?: string; role?: string } | null;
  }>;
  feedbackUpdatedAt?: string | null;
  succeededJobs?: Array<{ id: string; updatedAt: string }>;
  callLog?: Array<{ at: string; outcome: string }>;
}): RequestHistoryEvent[] {
  const events: RequestHistoryEvent[] = [
    { id: 'created', at: input.createdAt, kind: 'created', title: 'Заявка создана' },
  ];

  for (const row of input.statusHistory) {
    const from = statusLabel(row.fromStatus);
    const to = statusLabel(row.toStatus);
    events.push({
      id: `status-${row.id}`,
      at: row.createdAt,
      kind: 'status',
      title: `Статус: ${to}`,
      detail:
        [row.fromStatus ? `было ${from}` : null, row.actor?.fullName].filter(Boolean).join(' · ') ||
        undefined,
    });
  }

  for (const message of input.messages) {
    const role = message.author?.role?.toUpperCase();
    const title =
      role === 'CLIENT'
        ? 'Сообщение от клиента'
        : role === 'MANAGER' || role === 'ADMINISTRATOR'
          ? 'Сообщение менеджера'
          : 'Сообщение';
    events.push({
      id: `message-${message.id}`,
      at: message.createdAt,
      kind: 'message',
      title,
      detail: message.author?.fullName || undefined,
    });
  }

  if (input.feedbackUpdatedAt) {
    events.push({
      id: 'feedback',
      at: input.feedbackUpdatedAt,
      kind: 'feedback',
      title: 'Оценка диагноза ИИ сохранена',
    });
  }

  for (const [index, entry] of (input.callLog ?? []).entries()) {
    events.push({
      id: `call-${entry.at}-${index}`,
      at: entry.at,
      kind: 'call',
      title: CALL_OUTCOME_LABEL[entry.outcome] || 'Звонок',
    });
  }

  for (const job of input.succeededJobs ?? []) {
    events.push({
      id: `crm-${job.id}`,
      at: job.updatedAt,
      kind: 'crm',
      title: 'Заявка передана в учётную систему',
    });
  }

  return events.sort((a, b) => new Date(b.at).getTime() - new Date(a.at).getTime());
}
