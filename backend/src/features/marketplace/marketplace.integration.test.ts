import { MongoMemoryServer } from 'mongodb-memory-server';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createApp } from '../../app.js';
import { connectDatabase, disconnectDatabase } from '../../config/database.js';
import { User } from '../auth/user.model.js';
import { Product } from '../products/product.model.js';

let mongo: MongoMemoryServer;
const app = createApp();
const base = {
  category: 'Silk',
  fabricType: 'Satin',
  description: 'Premium textile suitable for professional garment production.',
  colors: ['Ivory'],
  specifications: { composition: '100% natural fiber' },
  price: 25,
  unit: 'meter',
  moq: 5,
  stock: 20,
  available: true,
  images: [],
};

beforeAll(async () => {
  mongo = await MongoMemoryServer.create();
  await connectDatabase(mongo.getUri());
  const active = await User.create({
    email: 'catalog-active@test.dev',
    passwordHash: 'hash',
    role: 'supplier',
    verified: true,
    onboardingComplete: true,
  });
  const disabled = await User.create({
    email: 'catalog-disabled@test.dev',
    passwordHash: 'hash',
    role: 'supplier',
    verified: true,
    onboardingComplete: true,
    accountStatus: 'disabled',
  });
  await Product.create([
    {
      ...base,
      supplierId: active._id,
      name: 'Ivory Heritage Silk',
      slug: 'ivory-heritage-silk',
    },
    {
      ...base,
      supplierId: active._id,
      name: 'Blue Cotton',
      slug: 'blue-cotton',
      category: 'Cotton',
      fabricType: 'Canvas',
      colors: ['Blue'],
      price: 12,
    },
    {
      ...base,
      supplierId: active._id,
      name: 'Hidden Silk',
      slug: 'hidden-silk',
      available: false,
    },
    {
      ...base,
      supplierId: active._id,
      name: 'Sold Out Silk',
      slug: 'sold-out-silk',
      stock: 0,
    },
    {
      ...base,
      supplierId: disabled._id,
      name: 'Disabled Supplier Silk',
      slug: 'disabled-supplier-silk',
    },
  ]);
});
afterAll(async () => {
  await disconnectDatabase();
  await mongo.stop();
});

describe('public marketplace', () => {
  it('returns only active, available, in-stock Supplier products with stable facets', async () => {
    const catalog = await request(app)
      .get('/api/marketplace/products')
      .expect(200);
    expect(
      catalog.body.items.map((item: { name: string }) => item.name).sort(),
    ).toEqual(['Blue Cotton', 'Ivory Heritage Silk']);
    expect(catalog.body.pagination).toMatchObject({
      page: 1,
      total: 2,
      pages: 1,
    });
    expect(catalog.body.items[0]).not.toHaveProperty('supplier.email');
    expect(catalog.body.items[0]).not.toHaveProperty('images.0.publicId');
    const facets = await request(app)
      .get('/api/marketplace/facets')
      .expect(200);
    expect(facets.body.facets.categories).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ _id: 'Silk', count: 1 }),
      ]),
    );
  });

  it('combines escaped search, indexed filters, sorting, and pagination', async () => {
    const filtered = await request(app)
      .get(
        '/api/marketplace/products?q=Ivory&category=Silk&color=Ivory&minPrice=20&maxPrice=30&sort=price-desc&limit=1&page=1',
      )
      .expect(200);
    expect(filtered.body.items).toHaveLength(1);
    expect(filtered.body.items[0].name).toBe('Ivory Heritage Silk');
    const escaped = await request(app)
      .get('/api/marketplace/products?q=.*')
      .expect(200);
    expect(escaped.body.items).toHaveLength(0);
  });

  it('rejects malformed query values and caps page size', async () => {
    await request(app).get('/api/marketplace/products?limit=1000').expect(422);
    await request(app)
      .get('/api/marketplace/products?minPrice=50&maxPrice=10')
      .expect(422);
    await request(app)
      .get('/api/marketplace/products?unknown=true')
      .expect(422);
  });

  it('serves collision-safe slug details and related products', async () => {
    const catalog = await request(app)
      .get('/api/marketplace/products?category=Silk')
      .expect(200);
    const slug = catalog.body.items[0].catalogSlug as string;
    const detail = await request(app)
      .get(`/api/marketplace/products/${slug}`)
      .expect(200);
    expect(detail.body.product.name).toBe('Ivory Heritage Silk');
    const related = await request(app)
      .get(`/api/marketplace/products/${slug}/related`)
      .expect(200);
    expect(related.body.items).toEqual([]);
    await request(app)
      .get(`/api/marketplace/products/wrong-${slug.split('-').at(-1)}`)
      .expect(404);
  });
});
