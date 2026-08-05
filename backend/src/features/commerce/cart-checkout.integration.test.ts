import { MongoMemoryReplSet } from 'mongodb-memory-server';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createApp } from '../../app.js';
import { connectDatabase, disconnectDatabase } from '../../config/database.js';
import { User } from '../auth/user.model.js';
import { signAccessToken } from '../auth/token.service.js';
import { Product } from '../products/product.model.js';
import { Cart } from './cart.model.js';
import { Order } from './order.model.js';

let mongo: MongoMemoryReplSet;
const app = createApp();
const shippingAddress = {
  recipient: 'Buyer Contact',
  company: 'Buyer Studio',
  line1: '10 Textile Road',
  city: 'Ahmedabad',
  state: 'Gujarat',
  postalCode: '380001',
  country: 'India',
  phone: '+91 9000000000',
};
beforeAll(async () => {
  mongo = await MongoMemoryReplSet.create({ replSet: { count: 1 } });
  await connectDatabase(mongo.getUri());
});
afterAll(async () => {
  await disconnectDatabase();
  await mongo.stop();
});
async function identity(role: 'buyer' | 'supplier', email: string) {
  const user = await User.create({
    email,
    passwordHash: 'hash',
    role,
    verified: true,
    onboardingComplete: true,
  });
  return { user, auth: `Bearer ${signAccessToken(user.id, role)}` };
}
async function product(supplierId: unknown, name: string, stock = 20) {
  return Product.create({
    supplierId,
    name,
    slug: name.toLowerCase().replaceAll(' ', '-'),
    category: 'Silk',
    fabricType: 'Satin',
    description: 'Premium fabric suitable for professional garment production.',
    colors: ['Ivory'],
    specifications: { composition: '100% Silk' },
    price: 12.345,
    unit: 'meter',
    moq: 5,
    stock,
    available: true,
  });
}

describe('buyer cart and checkout', () => {
  it('enforces Buyer access, MOQ, integer stock bounds, one line, update, removal, and clear', async () => {
    const supplier = await identity('supplier', 'cart-supplier@test.dev');
    const buyer = await identity('buyer', 'cart-buyer@test.dev');
    const item = await product(supplier.user._id, 'Cart Silk', 12);
    await request(app)
      .get('/api/cart')
      .set('Authorization', supplier.auth)
      .expect(403);
    await request(app)
      .post('/api/cart/items')
      .set('Authorization', buyer.auth)
      .send({ productId: item.id, quantity: 4 })
      .expect(422);
    await request(app)
      .post('/api/cart/items')
      .set('Authorization', buyer.auth)
      .send({ productId: item.id, quantity: 5.5 })
      .expect(422);
    await request(app)
      .post('/api/cart/items')
      .set('Authorization', buyer.auth)
      .send({ productId: item.id, quantity: 13 })
      .expect(409);
    const added = await request(app)
      .post('/api/cart/items')
      .set('Authorization', buyer.auth)
      .send({ productId: item.id, quantity: 5, unitPrice: 1 })
      .expect(422);
    expect(added.body.error.code).toBe('VALIDATION_ERROR');
    await request(app)
      .post('/api/cart/items')
      .set('Authorization', buyer.auth)
      .send({ productId: item.id, quantity: 5 })
      .expect(201);
    const replaced = await request(app)
      .post('/api/cart/items')
      .set('Authorization', buyer.auth)
      .send({ productId: item.id, quantity: 6 })
      .expect(200);
    expect(replaced.body.cart.lines).toHaveLength(1);
    expect(replaced.body.cart.lines[0]).toMatchObject({
      quantity: 6,
      unitPrice: 12.35,
      subtotal: 74.1,
    });
    await request(app)
      .patch(`/api/cart/items/${item.id}`)
      .set('Authorization', buyer.auth)
      .send({ quantity: 7 })
      .expect(200);
    await request(app)
      .delete(`/api/cart/items/${item.id}`)
      .set('Authorization', buyer.auth)
      .expect(200);
    await request(app)
      .post('/api/cart/items')
      .set('Authorization', buyer.auth)
      .send({ productId: item.id, quantity: 5 })
      .expect(201);
    await request(app)
      .delete('/api/cart')
      .set('Authorization', buyer.auth)
      .expect(204);
    expect(
      (await Cart.findOne({ buyerId: buyer.user._id }))?.lines,
    ).toHaveLength(0);
  });

  it('recalculates price and rejects stale availability or insufficient stock', async () => {
    const supplier = await identity('supplier', 'stale-supplier@test.dev');
    const buyer = await identity('buyer', 'stale-buyer@test.dev');
    const item = await product(supplier.user._id, 'Changing Silk', 10);
    await request(app)
      .post('/api/cart/items')
      .set('Authorization', buyer.auth)
      .send({ productId: item.id, quantity: 5 })
      .expect(201);
    await Product.updateOne({ _id: item._id }, { $set: { price: 20 } });
    const preview = await request(app)
      .get('/api/checkout/preview')
      .set('Authorization', buyer.auth)
      .expect(200);
    expect(preview.body.preview).toMatchObject({
      subtotal: 100,
      total: 100,
      currency: 'INR',
    });
    await Product.updateOne({ _id: item._id }, { $set: { stock: 4 } });
    const stale = await request(app)
      .get('/api/checkout/preview')
      .set('Authorization', buyer.auth)
      .expect(409);
    expect(stale.body.error.code).toBe('INSUFFICIENT_STOCK');
  });

  it('places exactly one server-priced order, decrements once, clears cart, and protects confirmation', async () => {
    const supplier = await identity('supplier', 'order-supplier@test.dev');
    const buyer = await identity('buyer', 'order-buyer@test.dev');
    const other = await identity('buyer', 'other-buyer@test.dev');
    const item = await product(supplier.user._id, 'Order Silk', 20);
    await request(app)
      .post('/api/cart/items')
      .set('Authorization', buyer.auth)
      .send({ productId: item.id, quantity: 5 })
      .expect(201);
    const first = await request(app)
      .post('/api/checkout/orders')
      .set('Authorization', buyer.auth)
      .set('Idempotency-Key', 'stable-order-key')
      .send({ shippingAddress })
      .expect(201);
    expect(first.body.order).toMatchObject({
      status: 'pending',
      currency: 'INR',
      subtotal: 61.75,
      total: 61.75,
    });
    const duplicate = await request(app)
      .post('/api/checkout/orders')
      .set('Authorization', buyer.auth)
      .set('Idempotency-Key', 'stable-order-key')
      .send({ shippingAddress })
      .expect(200);
    expect(duplicate.body.duplicate).toBe(true);
    expect(duplicate.body.order._id).toBe(first.body.order._id);
    expect(await Order.countDocuments({ buyerId: buyer.user._id })).toBe(1);
    expect((await Product.findById(item._id))?.stock).toBe(15);
    expect(
      (await Cart.findOne({ buyerId: buyer.user._id }))?.lines,
    ).toHaveLength(0);
    await request(app)
      .get(`/api/orders/${first.body.order.orderNumber}`)
      .set('Authorization', buyer.auth)
      .expect(200);
    await request(app)
      .get(`/api/orders/${first.body.order.orderNumber}`)
      .set('Authorization', other.auth)
      .expect(404);
  });

  it('allows only one competing checkout to claim the final stock', async () => {
    const supplier = await identity('supplier', 'race-supplier@test.dev');
    const one = await identity('buyer', 'race-one@test.dev');
    const two = await identity('buyer', 'race-two@test.dev');
    const item = await product(supplier.user._id, 'Final Stock Silk', 5);
    await Promise.all([
      request(app)
        .post('/api/cart/items')
        .set('Authorization', one.auth)
        .send({ productId: item.id, quantity: 5 })
        .expect(201),
      request(app)
        .post('/api/cart/items')
        .set('Authorization', two.auth)
        .send({ productId: item.id, quantity: 5 })
        .expect(201),
    ]);
    const results = await Promise.all([
      request(app)
        .post('/api/checkout/orders')
        .set('Authorization', one.auth)
        .set('Idempotency-Key', 'race-order-one')
        .send({ shippingAddress }),
      request(app)
        .post('/api/checkout/orders')
        .set('Authorization', two.auth)
        .set('Idempotency-Key', 'race-order-two')
        .send({ shippingAddress }),
    ]);
    expect(results.map((result) => result.status).sort()).toEqual([201, 409]);
    expect(await Order.countDocuments({ 'lines.productId': item._id })).toBe(1);
    expect((await Product.findById(item._id))?.stock).toBe(0);
  });

  it('collapses concurrent submissions with the same idempotency key', async () => {
    const supplier = await identity('supplier', 'idempotent-supplier@test.dev');
    const buyer = await identity('buyer', 'idempotent-buyer@test.dev');
    const item = await product(supplier.user._id, 'Idempotent Silk', 10);
    await request(app)
      .post('/api/cart/items')
      .set('Authorization', buyer.auth)
      .send({ productId: item.id, quantity: 5 })
      .expect(201);
    const submissions = await Promise.all([
      request(app)
        .post('/api/checkout/orders')
        .set('Authorization', buyer.auth)
        .set('Idempotency-Key', 'same-concurrent-key')
        .send({ shippingAddress }),
      request(app)
        .post('/api/checkout/orders')
        .set('Authorization', buyer.auth)
        .set('Idempotency-Key', 'same-concurrent-key')
        .send({ shippingAddress }),
    ]);
    expect(submissions.map((result) => result.status).sort()).toEqual([
      200, 201,
    ]);
    expect(submissions[0]!.body.order._id).toBe(submissions[1]!.body.order._id);
    expect(await Order.countDocuments({ buyerId: buyer.user._id })).toBe(1);
    expect((await Product.findById(item._id))?.stock).toBe(5);
  });
});
