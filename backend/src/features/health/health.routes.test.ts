import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { createApp } from '../../app.js';

describe('GET /api/health', () => {
  it('reports degraded health while the database is disconnected', async () => {
    const response = await request(createApp()).get('/api/health').expect(503);
    expect(response.body).toEqual({
      status: 'degraded',
      service: 'fabricflow-api',
      database: 'disconnected',
    });
  });

  it('applies security headers and the configured CORS allowlist', async () => {
    const allowed = await request(createApp())
      .get('/api/health')
      .set('Origin', 'http://localhost:5173');
    expect(allowed.headers['access-control-allow-origin']).toBe(
      'http://localhost:5173',
    );
    expect(allowed.headers['x-content-type-options']).toBe('nosniff');

    const denied = await request(createApp())
      .get('/api/health')
      .set('Origin', 'https://attacker.example');
    expect(denied.headers).not.toHaveProperty('access-control-allow-origin');
  });

  it('rejects operator and prototype-pollution keys before routing', async () => {
    const response = await request(createApp())
      .post('/api/auth/login')
      .send({ email: { $ne: null }, password: 'irrelevant' })
      .expect(400);
    expect(response.body.error.code).toBe('UNSAFE_INPUT');
  });
});
