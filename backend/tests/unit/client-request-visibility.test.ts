import { serializeDetail, serializeListItem } from '../../src/modules/serviceRequests/serviceRequests.serialize.js';

const row = {
  id: '11111111-1111-1111-1111-111111111111',
  status: 'IN_PROGRESS',
  version: 2,
  clientId: 'client',
  guestName: null,
  guestPhone: null,
  guestEmail: null,
  consultationSessionId: 'session',
  snapshotMake: 'BMW',
  snapshotModel: 'X5',
  snapshotSymptoms: 'стук',
  createdAt: new Date('2026-11-01T10:00:00.000Z'),
  updatedAt: new Date('2026-11-01T10:00:00.000Z'),
  client: { id: 'client', fullName: 'Клиент', phone: '7900', email: 'a@b.c' },
  assignedManagerId: 'manager',
  assignedManager: { id: 'manager', fullName: 'Приёмщик' },
  firstResponseAt: null,
  staffNote: 'внутренняя заметка',
  callLog: [{ at: '2026-11-01T10:00:00.000Z', outcome: 'AGREED' }],
  unreadFromClient: 1,
  consultationSession: {
    id: 'session',
    status: 'COMPLETED',
    progressPercent: 100,
    flowState: { diagnosis: { summary: 'подшипник', confidence: 0.4 } },
    messages: [],
    extracted: null,
    recommendations: [],
    feedback: {
      id: 'fb',
      verdict: 'INCORRECT',
      actualCause: 'ступица',
      worksDone: 'замена ступицы',
      repairAmountMinor: 1200000,
      workOrderNumber: 'ЗН-1',
      repairCompletedAt: new Date('2026-11-02T00:00:00.000Z'),
      createdAt: new Date('2026-11-02T00:00:00.000Z'),
      updatedAt: new Date('2026-11-02T00:00:00.000Z'),
      manager: { id: 'manager', fullName: 'Приёмщик' },
    },
  },
  bookings: [],
};

describe('client request serialization', () => {
  it('hides staff notes, call log and AI verdict from CLIENT', () => {
    const detail = serializeDetail(row, 15 * 60_000, 'CLIENT');
    expect(detail.staffNote).toBeUndefined();
    expect(detail.callLog).toBeUndefined();
    expect(detail.consultationSession?.feedback?.verdict).toBeUndefined();
    expect(detail.consultationSession?.feedback?.actualCause).toBeUndefined();
    expect(detail.consultationSession?.feedback?.worksDone).toBe('замена ступицы');
    expect(detail.consultationSession?.feedback?.repairAmountMinor).toBe(1200000);
  });

  it('keeps staff fields for MANAGER', () => {
    const detail = serializeDetail(row, 15 * 60_000, 'MANAGER');
    expect(detail.staffNote).toBe('внутренняя заметка');
    expect(detail.consultationSession?.feedback?.verdict).toBe('INCORRECT');
  });

  it('hides verdict on the client list', () => {
    const item = serializeListItem(row, 15 * 60_000, 'CLIENT');
    expect(item.consultationSession?.feedback?.verdict).toBeUndefined();
    expect(item.consultationSession?.feedback?.worksDone).toBeNull();
  });
});
