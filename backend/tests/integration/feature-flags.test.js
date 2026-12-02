import { describe, expect, it, beforeEach } from '@jest/globals';
import request from 'supertest';
import bcrypt from 'bcryptjs';
import prisma from '../../src/lib/prisma.js';
import { app, truncateAll } from '../helpers.js';

describe('feature flags', () => {
  beforeEach(() => truncateAll());

  async function adminToken() {
    const hash = await bcrypt.hash('Password123!ab', 8);
    await prisma.user.create({
      data: {
        email: 'flags-admin@test.local',
        passwordHash: hash,
        fullName: 'A',
        phone: '+7',
        role: 'ADMINISTRATOR',
      },
    });
    const login = await request(app)
      .post('/api/auth/login')
      .send({ email: 'flags-admin@test.local', password: 'Password123!ab' });
    return login.body.accessToken;
  }

  it('public flags include consult and booking', async () => {
    const res = await request(app).get('/api/content/feature-flags');
    expect(res.status).toBe(200);
    expect(res.body.flags.consult_public).toBe(true);
    expect(res.body.flags.booking_public).toBe(true);
    expect(res.body.flags.diagnosis_async).toBeUndefined();
  });

  it('admin can disable public consult', async () => {
    const at = await adminToken();
    const patch = await request(app)
      .patch('/api/admin/feature-flags/consult_public')
      .set('Authorization', `Bearer ${at}`)
      .send({ enabled: false });
    expect(patch.status).toBe(200);
    expect(patch.body.dbEnabled).toBe(false);

    const pub = await request(app).get('/api/content/feature-flags');
    expect(pub.body.flags.consult_public).toBe(false);

    const start = await request(app).post('/api/consultations').send({});
    expect(start.status).toBe(503);
    expect(start.body.code).toBe('FEATURE_DISABLED');
  });
});
