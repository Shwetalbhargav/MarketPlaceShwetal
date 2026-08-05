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
});
