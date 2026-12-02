import request from 'supertest';
import bcrypt from 'bcryptjs';
import prisma from '../../src/lib/prisma.js';
import { app, registerClient, truncateAll } from '../helpers.js';

async function openRequest() {
  const hash = await bcrypt.hash('Password123!ab', 8);
  await prisma.user.create({
    data: {
      email: 'sla-mgr@test.local',
      passwordHash: hash,
      fullName: 'Менеджер SLA',
      phone: '+79990000001',
      role: 'MANAGER',
    },
  });
  const { token: clientTok } = await registerClient({ email: 'sla-client@test.local' });
  const me = await request(app).get('/api/users/me').set('Authorization', `Bearer ${clientTok}`);
  const session = await prisma.consultationSession.create({
    data: { clientId: me.body.id, status: 'COMPLETED', progressPercent: 100 },
  });
  const row = await prisma.serviceRequest.create({
    data: {
      clientId: me.body.id,
      consultationSessionId: session.id,
      status: 'NEW',
      snapshotSymptoms: 'Стук в подвеске',
    },
  });
  const login = await request(app)
    .post('/api/auth/login')
    .send({ email: 'sla-mgr@test.local', password: 'Password123!ab' });
  if (!login.body.accessToken) {
    throw new Error(`login ${login.status} ${JSON.stringify(login.body)}`);
  }
  return { requestId: row.id, token: login.body.accessToken };
}

describe('first response is a recorded customer contact', () => {
  beforeEach(() => truncateAll());

  it('does not treat starting processing or a missed call as a customer response', async () => {
    const { requestId, token } = await openRequest();

    const started = await request(app)
      .patch(`/api/service-requests/${requestId}`)
      .set('Authorization', `Bearer ${token}`)
      .send({ status: 'IN_PROGRESS', expectedVersion: 1 });
    expect(started.status).toBe(200);
    expect(started.body.status).toBe('IN_PROGRESS');
    expect(started.body.firstResponseAt).toBeNull();

    const detail = await request(app)
      .get(`/api/service-requests/${requestId}`)
      .set('Authorization', `Bearer ${token}`);
    expect(detail.body.assignedManagerId).toEqual(expect.any(String));

    const missed = await request(app)
      .patch(`/api/service-requests/${requestId}`)
      .set('Authorization', `Bearer ${token}`)
      .send({ callOutcome: 'DID_NOT_REACH', expectedVersion: started.body.version });
    expect(missed.status).toBe(200);
    expect(missed.body.firstResponseAt).toBeNull();
    expect(missed.body.callLog).toHaveLength(1);

    const agreed = await request(app)
      .patch(`/api/service-requests/${requestId}`)
      .set('Authorization', `Bearer ${token}`)
      .send({ callOutcome: 'AGREED', expectedVersion: missed.body.version });
    expect(agreed.status).toBe(200);
    expect(agreed.body.firstResponseAt).toEqual(expect.any(String));
  });

  it('records the first response when a staff message is sent', async () => {
    const { requestId, token } = await openRequest();
    const message = await request(app)
      .post(`/api/service-requests/${requestId}/messages`)
      .set('Authorization', `Bearer ${token}`)
      .send({ body: 'Можем принять завтра в 10:00.' });
    expect(message.status).toBe(201);

    const detail = await request(app)
      .get(`/api/service-requests/${requestId}`)
      .set('Authorization', `Bearer ${token}`);
    expect(detail.body.firstResponseAt).toEqual(expect.any(String));
    expect(detail.body.status).toBe('NEW');
  });
});