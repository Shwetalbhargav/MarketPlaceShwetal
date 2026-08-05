import { MongoMemoryReplSet } from 'mongodb-memory-server';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createApp } from '../../app.js';
import { connectDatabase, disconnectDatabase } from '../../config/database.js';
import { signAccessToken } from '../auth/token.service.js';
import { User } from '../auth/user.model.js';
import { Product } from '../products/product.model.js';
import { Order } from './order.model.js';

let mongo: MongoMemoryReplSet;
const app = createApp();
beforeAll(async () => { mongo = await MongoMemoryReplSet.create({ replSet: { count: 1 } }); await connectDatabase(mongo.getUri()); });
afterAll(async () => { await disconnectDatabase(); await mongo.stop(); });
async function identity(role: 'buyer' | 'supplier', email: string) {
  const user = await User.create({ email, passwordHash: 'hash', role, verified: true, onboardingComplete: true });
  return { user, auth: `Bearer ${signAccessToken(user.id, role)}` };
}
const address = { recipient: 'Buyer Contact', company: 'Studio', line1: '10 Textile Road', city: 'Ahmedabad', state: 'Gujarat', postalCode: '380001', country: 'India', phone: '+91 9000000000' };
async function multiOrder(suffix: string) {
  const buyer = await identity('buyer', `orders-buyer-${suffix}@test.dev`);
  const one = await identity('supplier', `orders-one-${suffix}@test.dev`);
  const two = await identity('supplier', `orders-two-${suffix}@test.dev`);
  const product = async (supplierId: unknown, name: string) => Product.create({ supplierId, name, slug: `${name.toLowerCase()}-${suffix}`, category: 'Silk', fabricType: 'Satin', description: 'Premium professional textile for production.', colors: ['Ivory'], specifications: { composition: 'Silk' }, price: 20, unit: 'meter', moq: 1, stock: 10, available: true });
  const first = await product(one.user._id, 'First fabric'); const second = await product(two.user._id, 'Second fabric');
  const now = new Date();
  const line = (item: typeof first, supplierId: typeof one.user._id) => ({ productId: item._id, supplierId, name: item.name, catalogSlug: item.slug, unit: item.unit, quantity: 2, unitPrice: 20, subtotal: 40 });
  const fulfillment = (supplierId: typeof one.user._id) => ({ supplierId, status: 'pending', version: 0, statusUpdatedAt: now, events: [{ status: 'pending', actorId: buyer.user._id, actorRole: 'buyer', occurredAt: now }] });
  const order = await Order.create({ buyerId: buyer.user._id, orderNumber: `FF-ORDER-${suffix}`, idempotencyKey: `orders-key-${suffix}`, status: 'pending', currency: 'INR', lines: [line(first, one.user._id), line(second, two.user._id)], subtotal: 80, total: 80, shippingAddress: address, fulfillments: [fulfillment(one.user._id), fulfillment(two.user._id)] });
  return { buyer, one, two, order };
}

describe('order management', () => {
  it('isolates Buyer ownership and each Supplier line subset across list and detail', async () => {
    const { buyer, one, two, order } = await multiOrder('isolation');
    const stranger = await identity('buyer', 'orders-stranger@test.dev');
    const buyerList = await request(app).get('/api/orders?view=current&page=1&limit=1').set('Authorization', buyer.auth).expect(200);
    expect(buyerList.body.items[0].lines).toHaveLength(2);
    await request(app).get(`/api/orders/${order.orderNumber}`).set('Authorization', stranger.auth).expect(404);
    const first = await request(app).get(`/api/supplier/orders/${order.orderNumber}`).set('Authorization', one.auth).expect(200);
    const second = await request(app).get(`/api/supplier/orders/${order.orderNumber}`).set('Authorization', two.auth).expect(200);
    expect(first.body.order.lines).toHaveLength(1);
    expect(second.body.order.lines).toHaveLength(1);
    expect(first.body.order.lines[0].supplierId).toBe(one.user.id);
    expect(second.body.order.lines[0].supplierId).toBe(two.user.id);
    expect(first.body.order.lines[0].name).not.toBe(second.body.order.lines[0].name);
  });

  it('enforces forward transitions, versions, terminal behavior, and event history', async () => {
    const { buyer, one, order } = await multiOrder('lifecycle');
    await request(app).patch(`/api/supplier/orders/${order.orderNumber}/status`).set('Authorization', buyer.auth).send({ status: 'accepted', version: 0 }).expect(403);
    const skipped = await request(app).patch(`/api/supplier/orders/${order.orderNumber}/status`).set('Authorization', one.auth).send({ status: 'preparing', version: 0 }).expect(409);
    expect(skipped.body.error.code).toBe('INVALID_TRANSITION');
    let version = 0;
    for (const status of ['accepted', 'preparing', 'ready_for_dispatch', 'completed'] as const) {
      const updated = await request(app).patch(`/api/supplier/orders/${order.orderNumber}/status`).set('Authorization', one.auth).send({ status, version }).expect(200);
      version = updated.body.order.version;
    }
    const stale = await request(app).patch(`/api/supplier/orders/${order.orderNumber}/status`).set('Authorization', one.auth).send({ status: 'completed', version: 0 }).expect(409);
    expect(stale.body.error.code).toBe('STALE_ORDER');
    const terminal = await request(app).patch(`/api/supplier/orders/${order.orderNumber}/status`).set('Authorization', one.auth).send({ status: 'accepted', version }).expect(409);
    expect(terminal.body.error.code).toBe('INVALID_TRANSITION');
    const detail = await request(app).get(`/api/supplier/orders/${order.orderNumber}`).set('Authorization', one.auth).expect(200);
    expect(detail.body.order.events.map((event: { status: string }) => event.status)).toEqual(['pending', 'accepted', 'preparing', 'ready_for_dispatch', 'completed']);
  });

  it('filters Supplier queues and reports database-backed empty and dashboard totals', async () => {
    const { one } = await multiOrder('metrics');
    const empty = await identity('supplier', 'orders-empty@test.dev');
    const pending = await request(app).get('/api/supplier/orders?status=pending&page=1&limit=10').set('Authorization', one.auth).expect(200);
    expect(pending.body.pagination).toMatchObject({ page: 1, total: 1, pages: 1 });
    expect(pending.body.items).toHaveLength(1);
    const completed = await request(app).get('/api/supplier/orders?status=completed').set('Authorization', one.auth).expect(200);
    expect(completed.body.items).toHaveLength(0);
    const metrics = await request(app).get('/api/supplier/orders/dashboard').set('Authorization', one.auth).expect(200);
    expect(metrics.body.summary).toMatchObject({ products: 1, totalStock: 10, incomingOrders: 1, activeOrders: 1, completedOrders: 0 });
    const zero = await request(app).get('/api/supplier/orders/dashboard').set('Authorization', empty.auth).expect(200);
    expect(zero.body.summary).toMatchObject({ products: 0, incomingOrders: 0, activeOrders: 0, completedOrders: 0 });
  });
});
