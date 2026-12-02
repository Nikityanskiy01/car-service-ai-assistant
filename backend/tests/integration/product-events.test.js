import { describe, expect, it } from '@jest/globals';
import request from 'supertest';
import prisma from '../../src/lib/prisma.js';
import { app } from '../helpers.js';

describe('product events', () => {
  it('accepts funnel event', async () => {
    const res = await request(app).post('/api/product-events').send({ name: 'consult_started', props: { guest: true } });
    expect(res.status).toBe(204);
    const stored = await prisma.productEvent.findMany({ where: { name: 'consult_started' } });
    expect(stored.length).toBeGreaterThanOrEqual(1);
  });

  it('rejects invalid name', async () => {
    const res = await request(app).post('/api/product-events').send({ name: 'Bad Event' });
    expect(res.status).toBe(400);
    expect(res.body.code).toBe('VALIDATION_ERROR');
    expect(res.headers['content-type']).toMatch(/problem\+json/);
  });
});
