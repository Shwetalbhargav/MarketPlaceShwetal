import { MongoMemoryServer } from 'mongodb-memory-server';
import jwt from 'jsonwebtoken';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createApp } from '../../app.js';
import { connectDatabase, disconnectDatabase } from '../../config/database.js';
import { env } from '../../config/env.js';
import { hashToken } from './token.service.js';
import { User } from './user.model.js';

let mongo: MongoMemoryServer;
const app = createApp();
const password = 'SecurePass123';

beforeAll(async () => {
  mongo = await MongoMemoryServer.create();
  await connectDatabase(mongo.getUri());
});

afterAll(async () => {
  await disconnectDatabase();
  await mongo.stop();
});

async function registerAndVerify(email: string, role: 'buyer' | 'supplier') {
  await request(app)
    .post('/api/auth/register')
    .send({ email, password, role })
    .expect(201);
  await User.updateOne({ email }, { verified: true });
}

describe('auth lifecycle', () => {
  it('validates fields and safely rejects normalized duplicate email', async () => {
    const invalid = await request(app)
      .post('/api/auth/register')
      .send({ email: 'bad', password: 'short', role: 'buyer' })
      .expect(422);
    expect(invalid.body.error.fields).toHaveProperty('email');
    await registerAndVerify('buyer@example.com', 'buyer');
    await request(app)
      .post('/api/auth/register')
      .send({ email: ' BUYER@example.com ', password, role: 'buyer' })
      .expect(409);
  });

  it('logs in, loads me, rotates refresh, and revokes logout credentials', async () => {
    const agent = request.agent(app);
    const login = await agent
      .post('/api/auth/login')
      .send({ email: 'buyer@example.com', password })
      .expect(200);
    expect(login.body.user).not.toHaveProperty('passwordHash');
    const firstCookie = login.headers['set-cookie'] as unknown as string[];
    await agent
      .get('/api/auth/me')
      .set('Authorization', `Bearer ${login.body.accessToken}`)
      .expect(200);
    const refresh = await request(app)
      .post('/api/auth/refresh')
      .set('Cookie', firstCookie)
      .expect(200);
    expect(refresh.headers['set-cookie']).not.toEqual(firstCookie);
    await request(app)
      .post('/api/auth/refresh')
      .set('Cookie', firstCookie)
      .expect(401);
    const activeCookie = refresh.headers['set-cookie'] as unknown as string[];
    await request(app)
      .post('/api/auth/logout')
      .set('Cookie', activeCookie)
      .expect(204);
    await request(app)
      .post('/api/auth/refresh')
      .set('Cookie', activeCookie)
      .expect(401);
  });

  it('enforces role checks and disables active identities', async () => {
    await registerAndVerify('supplier@example.com', 'supplier');
    const login = await request(app)
      .post('/api/auth/login')
      .send({ email: 'supplier@example.com', password })
      .expect(200);
    await request(app)
      .get('/api/auth/buyer-check')
      .set('Authorization', `Bearer ${login.body.accessToken}`)
      .expect(403);
    await request(app)
      .get('/api/auth/supplier-check')
      .set('Authorization', `Bearer ${login.body.accessToken}`)
      .expect(200);
    await User.updateOne(
      { email: 'supplier@example.com' },
      { accountStatus: 'disabled' },
    );
    await request(app)
      .get('/api/auth/me')
      .set('Authorization', `Bearer ${login.body.accessToken}`)
      .expect(401);
  });

  it('rejects an expired access token with the stable 401 contract', async () => {
    const user = await User.findOne({ email: 'buyer@example.com' });
    const expiredToken = jwt.sign({ role: 'buyer' }, env.JWT_ACCESS_SECRET, {
      subject: user!.id,
      expiresIn: -1,
      issuer: 'fabricflow-api',
      audience: 'fabricflow-web',
    });
    const response = await request(app)
      .get('/api/auth/me')
      .set('Authorization', `Bearer ${expiredToken}`)
      .expect(401);
    expect(response.body.error.code).toBe('TOKEN_EXPIRED');
  });

  it('supports verification and non-enumerating password recovery', async () => {
    const token = 'v'.repeat(64);
    await User.create({
      email: 'verify@example.com',
      passwordHash: 'not-returned',
      role: 'buyer',
      verificationTokenHash: hashToken(token),
      verificationExpiresAt: new Date(Date.now() + 60_000),
    });
    await request(app)
      .post('/api/auth/verify-email')
      .send({ token })
      .expect(200);
    const existing = await request(app)
      .post('/api/auth/recovery')
      .send({ email: 'verify@example.com' })
      .expect(200);
    const missing = await request(app)
      .post('/api/auth/recovery')
      .send({ email: 'missing@example.com' })
      .expect(200);
    expect(existing.body).toEqual(missing.body);
  });
});
