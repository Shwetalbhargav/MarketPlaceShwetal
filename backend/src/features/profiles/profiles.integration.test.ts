import { MongoMemoryReplSet } from 'mongodb-memory-server';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createApp } from '../../app.js';
import { connectDatabase, disconnectDatabase } from '../../config/database.js';
import { signAccessToken } from '../auth/token.service.js';
import { User } from '../auth/user.model.js';
import { BuyerProfile, SupplierProfile } from './profile.models.js';

let mongo: MongoMemoryReplSet;
const app = createApp();

beforeAll(async () => {
  mongo = await MongoMemoryReplSet.create({ replSet: { count: 1 } });
  await connectDatabase(mongo.getUri());
});
afterAll(async () => {
  await disconnectDatabase();
  await mongo.stop();
});

async function identity(email: string, role: 'buyer' | 'supplier') {
  const user = await User.create({
    email,
    passwordHash: 'hashed-not-plaintext',
    role,
    verified: true,
  });
  return { user, authorization: `Bearer ${signAccessToken(user.id, role)}` };
}

const buyerProfile = {
  businessType: 'Fashion studio',
  industry: 'Apparel',
  categoriesOfInterest: ['Silk'],
  preferredFabrics: ['Mulberry silk'],
  typicalOrderQuantity: 120,
  budgetMin: 10,
  budgetMax: 40,
  preferences: 'Natural dyes',
};
const supplierProfile = {
  businessName: 'Woven Mill',
  businessType: 'Manufacturer',
  contactName: 'Sam Supplier',
  phone: '+91 9999999999',
  address: {
    street: '1 Mill Road',
    city: 'Surat',
    region: 'Gujarat',
    postalCode: '395001',
    country: 'India',
  },
  operatingHours: '09:00-18:00',
  workingDays: ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'],
  categories: ['Silk'],
  fabricsOffered: ['Raw silk'],
  defaultMoq: 50,
  defaultMoqUnit: 'meter',
  businessInformation: 'Family operated',
};

describe('profiles and onboarding', () => {
  it('saves and resumes Buyer progress, then completes exactly one profile atomically', async () => {
    const buyer = await identity('profile-buyer@example.com', 'buyer');
    await request(app)
      .put('/api/profiles/onboarding')
      .set('Authorization', buyer.authorization)
      .send({
        complete: false,
        profile: { businessType: buyerProfile.businessType },
      })
      .expect(200);
    const resumed = await request(app)
      .get('/api/profiles/onboarding')
      .set('Authorization', buyer.authorization)
      .expect(200);
    expect(resumed.body.profile.businessType).toBe(buyerProfile.businessType);
    await request(app)
      .put('/api/profiles/onboarding')
      .set('Authorization', buyer.authorization)
      .send({ complete: true, profile: buyerProfile })
      .expect(200);
    expect(await BuyerProfile.countDocuments({ userId: buyer.user.id })).toBe(
      1,
    );
    expect((await User.findById(buyer.user.id))?.onboardingComplete).toBe(true);
  });

  it('rejects role-mismatched and invalid fields with field-level errors', async () => {
    const buyer = await identity('strict-buyer@example.com', 'buyer');
    const mismatch = await request(app)
      .put('/api/profiles/onboarding')
      .set('Authorization', buyer.authorization)
      .send({ complete: false, profile: { businessName: 'Not allowed' } })
      .expect(422);
    expect(mismatch.body.error.fields).toHaveProperty('profile');
    const invalid = await request(app)
      .put('/api/profiles/onboarding')
      .set('Authorization', buyer.authorization)
      .send({ complete: true, profile: { ...buyerProfile, budgetMax: 5 } })
      .expect(422);
    expect(invalid.body.error.fields).toHaveProperty('budgetMax');
  });

  it('creates and edits one Supplier profile while enforcing ownership', async () => {
    const supplier = await identity('profile-supplier@example.com', 'supplier');
    const other = await identity('other-supplier@example.com', 'supplier');
    await request(app)
      .put('/api/profiles/onboarding')
      .set('Authorization', supplier.authorization)
      .send({ complete: true, profile: supplierProfile })
      .expect(200);
    await request(app)
      .put('/api/profiles/me')
      .set('Authorization', supplier.authorization)
      .send({ businessInformation: 'Updated information' })
      .expect(200);
    const own = await request(app)
      .get(`/api/profiles/me?userId=${other.user.id}`)
      .set('Authorization', supplier.authorization)
      .expect(200);
    expect(own.body.profile.businessName).toBe(supplierProfile.businessName);
    await request(app)
      .get(`/api/profiles/me?userId=${supplier.user.id}`)
      .set('Authorization', other.authorization)
      .expect(404);
    expect(
      await SupplierProfile.countDocuments({ userId: supplier.user.id }),
    ).toBe(1);
  });
});
