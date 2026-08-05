import { mkdtemp, mkdir, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { MongoMemoryServer } from 'mongodb-memory-server';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { createApp } from '../../app.js';
import { connectDatabase, disconnectDatabase } from '../../config/database.js';
import { User } from '../auth/user.model.js';
import { signAccessToken } from '../auth/token.service.js';
import { Product } from './product.model.js';
import { setImageStorageForTests, type ImageStorage } from './storage.js';
import { seedFabricCatalog } from '../../scripts/seed-fabrics.js';

let mongo: MongoMemoryServer;
const app = createApp();
beforeAll(async () => {
  mongo = await MongoMemoryServer.create();
  await connectDatabase(mongo.getUri());
});
afterAll(async () => {
  await disconnectDatabase();
  await mongo.stop();
});
async function supplier(email: string) {
  const user = await User.create({
    email,
    passwordHash: 'hashed',
    role: 'supplier',
    verified: true,
    onboardingComplete: true,
  });
  return { user, auth: `Bearer ${signAccessToken(user.id, 'supplier')}` };
}
const valid = {
  name: 'Premium Silk',
  category: 'Silk',
  fabricType: 'Satin',
  description: 'Premium silk fabric for professional garment production.',
  colors: ['Ivory'],
  specifications: { composition: '100% Silk' },
  price: 25,
  unit: 'meter',
  moq: 10,
  stock: 20,
  available: true,
};
const png = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAusB9Y9Z9xkAAAAASUVORK5CYII=',
  'base64',
);

describe('supplier products', () => {
  it('enforces ownership, validation, and atomic stock boundaries', async () => {
    const one = await supplier('one@products.test');
    const two = await supplier('two@products.test');
    const created = await request(app)
      .post('/api/products')
      .set('Authorization', one.auth)
      .send(valid)
      .expect(201);
    await request(app)
      .get(`/api/products/${created.body.product._id}`)
      .set('Authorization', two.auth)
      .expect(404);
    const invalid = await request(app)
      .post('/api/products')
      .set('Authorization', one.auth)
      .send({ ...valid, name: 'Bad', price: -1 })
      .expect(422);
    expect(invalid.body.error.fields).toHaveProperty('price');
    await request(app)
      .patch(`/api/products/${created.body.product._id}/inventory`)
      .set('Authorization', one.auth)
      .send({ adjustment: -21 })
      .expect(422);
    const adjusted = await request(app)
      .patch(`/api/products/${created.body.product._id}/inventory`)
      .set('Authorization', one.auth)
      .send({ adjustment: -5 })
      .expect(200);
    expect(adjusted.body.product.stock).toBe(15);
  });
  it('compensates uploaded assets when a later storage operation fails', async () => {
    const owner = await supplier('media@products.test');
    const created = await request(app)
      .post('/api/products')
      .set('Authorization', owner.auth)
      .send({ ...valid, name: 'Media Silk' })
      .expect(201);
    const removed: string[] = [];
    let calls = 0;
    setImageStorageForTests({
      upload: async (_buffer, options) => {
        calls++;
        if (calls === 2) throw new Error('storage unavailable');
        return {
          secureUrl: 'https://example.test/image.png',
          publicId: `${options.folder}/${options.filename}`,
          width: 1,
          height: 1,
        };
      },
      remove: async (id) => {
        removed.push(id);
      },
    });
    await request(app)
      .post(`/api/products/${created.body.product._id}/images`)
      .set('Authorization', owner.auth)
      .field('altText', 'Silk sample')
      .attach('images', png, 'sample one.png')
      .attach('images', png, 'sample two..png')
      .expect(500);
    expect(removed).toHaveLength(1);
    expect(
      (await Product.findById(created.body.product._id))?.images,
    ).toHaveLength(0);
  });
  it('removes Cloudinary IDs containing path separators without route ambiguity', async () => {
    const owner = await supplier('remove-media@products.test');
    const removed: string[] = [];
    setImageStorageForTests({
      upload: vi.fn(),
      remove: async (id) => {
        removed.push(id);
      },
    });
    const product = await Product.create({
      ...valid,
      supplierId: owner.user._id,
      slug: 'remove-media',
      images: [
        {
          secureUrl: 'https://example.test/image.png',
          publicId: 'fabricflow/products/supplier/image',
          altText: 'Silk sample',
          width: 1,
          height: 1,
          primary: true,
          order: 0,
        },
      ],
    });
    await request(app)
      .delete(`/api/products/${product.id}/images`)
      .set('Authorization', owner.auth)
      .send({ publicId: 'fabricflow/products/supplier/image' })
      .expect(200);
    expect(removed).toEqual(['fabricflow/products/supplier/image']);
    expect((await Product.findById(product.id))?.images).toHaveLength(0);
  });
  it('keeps dry runs non-mutating and repeated seeds idempotent with spaced and double-dot paths', async () => {
    const owner = await supplier('seed@products.test');
    const root = await mkdtemp(join(tmpdir(), 'fabricflow-seed-'));
    const directory = join(root, 'Cotton', 'Cotton Canvas');
    await mkdir(directory, { recursive: true });
    await writeFile(join(directory, 'cotton canvas natural beige..png'), png);
    const uploads: string[] = [];
    const storage: ImageStorage = {
      upload: async (_buffer, options) => {
        const publicId = `${options.folder}/${options.filename}`;
        uploads.push(publicId);
        return {
          secureUrl: `https://example.test/${options.filename}`,
          publicId,
          width: 1,
          height: 1,
        };
      },
      remove: vi.fn(),
    };
    try {
      const dry = await seedFabricCatalog({
        rootDir: root,
        supplierId: owner.user._id,
        storage,
        dryRun: true,
      });
      expect(dry.scanned).toBe(1);
      expect(await Product.countDocuments({ supplierId: owner.user._id })).toBe(
        0,
      );
      await seedFabricCatalog({
        rootDir: root,
        supplierId: owner.user._id,
        storage,
        dryRun: false,
      });
      await seedFabricCatalog({
        rootDir: root,
        supplierId: owner.user._id,
        storage,
        dryRun: false,
      });
      expect(await Product.countDocuments({ supplierId: owner.user._id })).toBe(
        1,
      );
      expect(uploads).toHaveLength(1);
    } finally {
      await rm(root, { recursive: true, force: true });
    }
  });
});
