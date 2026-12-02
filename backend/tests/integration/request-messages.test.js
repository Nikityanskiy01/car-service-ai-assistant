import request from 'supertest';
import bcrypt from 'bcryptjs';
import prisma from '../../src/lib/prisma.js';
import { app, registerClient, truncateAll } from '../helpers.js';

async function fullServiceRequestForClient(token) {
  const s = await request(app)
    .post('/api/consultations')
    .set('Authorization', `Bearer ${token}`)
    .send({});
  const sid = s.body.id;
  for (let i = 0; i < 6; i++) {
    await request(app)
      .post(`/api/consultations/${sid}/messages`)
      .set('Authorization', `Bearer ${token}`)
      .send({ content: `x${i}` });
  }
  const sr = await request(app)
    .post(`/api/consultations/${sid}/service-request`)
    .set('Authorization', `Bearer ${token}`);
  return sr.body.id;
}

describe('request follow-up messages', () => {
  beforeEach(() => truncateAll());

  it('posts and lists; blocks when completed', async () => {
    const hash = await bcrypt.hash('Password123!ab', 8);
    await prisma.user.create({
      data: {
        email: 'mgr3@test.local',
        passwordHash: hash,
        fullName: 'M',
        phone: '+3',
        role: 'MANAGER',
      },
    });

    const { token: ct } = await registerClient({ email: 'cl2@t.test' });
    const rid = await fullServiceRequestForClient(ct);

    const ml = await request(app)
      .post('/api/auth/login')
      .send({ email: 'mgr3@test.local', password: 'Password123!ab' });
    const mt = ml.body.accessToken;

    const p1 = await request(app)
      .post(`/api/service-requests/${rid}/messages`)
      .set('Authorization', `Bearer ${mt}`)
      .send({ body: 'Здравствуйте, уточните время' });
    expect(p1.status).toBe(201);

    const g = await request(app)
      .get(`/api/service-requests/${rid}/messages`)
      .set('Authorization', `Bearer ${ct}`);
    expect(g.status).toBe(200);
    expect(g.body.length).toBeGreaterThanOrEqual(1);

    await prisma.serviceRequest.update({
      where: { id: rid },
      data: { status: 'COMPLETED' },
    });

    const p2 = await request(app)
      .post(`/api/service-requests/${rid}/messages`)
      .set('Authorization', `Bearer ${mt}`)
      .send({ body: 'ещё' });
    expect(p2.status).toBe(409);
  });

  it('does not mark staff messages read unless markRead=1', async () => {
    const hash = await bcrypt.hash('Password123!ab', 8);
    await prisma.user.create({
      data: {
        email: 'mgr-unread@test.local',
        passwordHash: hash,
        fullName: 'M',
        phone: '+31',
        role: 'MANAGER',
      },
    });
    const { token: ct } = await registerClient({ email: 'cl-unread@t.test' });
    const rid = await fullServiceRequestForClient(ct);
    const ml = await request(app)
      .post('/api/auth/login')
      .send({ email: 'mgr-unread@test.local', password: 'Password123!ab' });
    const mt = ml.body.accessToken;

    await request(app)
      .post(`/api/service-requests/${rid}/messages`)
      .set('Authorization', `Bearer ${ct}`)
      .send({ body: 'Когда можно приехать?' });

    const peek = await request(app)
      .get(`/api/service-requests/${rid}/messages`)
      .set('Authorization', `Bearer ${mt}`);
    expect(peek.status).toBe(200);

    const detail = await request(app)
      .get(`/api/service-requests/${rid}`)
      .set('Authorization', `Bearer ${mt}`);
    expect(detail.status).toBe(200);
    expect(detail.body.unreadFromClient).toBeGreaterThanOrEqual(1);

    const mark = await request(app)
      .get(`/api/service-requests/${rid}/messages?markRead=1`)
      .set('Authorization', `Bearer ${mt}`);
    expect(mark.status).toBe(200);

    const after = await request(app)
      .get(`/api/service-requests/${rid}`)
      .set('Authorization', `Bearer ${mt}`);
    expect(after.body.unreadFromClient).toBe(0);
  });
});
