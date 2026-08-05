import { Router } from 'express';
import mongoose from 'mongoose';
import { z, ZodError } from 'zod';
import { authenticate, authorize } from '../auth/auth.middleware.js';
import { Product } from '../products/product.model.js';
import {
  fulfillmentStatuses,
  Order,
  type FulfillmentStatus,
  type OrderDocument,
} from './order.model.js';

const transitionSchema = z.object({
  status: z.enum(fulfillmentStatuses),
  version: z.number().int().min(0),
}).strict();
const rank = new Map(fulfillmentStatuses.map((status, index) => [status, index]));
const nextStatus: Partial<Record<FulfillmentStatus, FulfillmentStatus>> = {
  pending: 'accepted',
  accepted: 'preparing',
  preparing: 'ready_for_dispatch',
  ready_for_dispatch: 'completed',
};
const pageInput = (query: Record<string, unknown>) => ({
  page: Math.max(1, Number(query.page) || 1),
  limit: Math.min(50, Math.max(1, Number(query.limit) || 10)),
});
const aggregateStatus = (order: Pick<OrderDocument, 'fulfillments'>) =>
  order.fulfillments.reduce<FulfillmentStatus>(
    (current, fulfillment) =>
      (rank.get(fulfillment.status) ?? 0) < (rank.get(current) ?? 0)
        ? fulfillment.status
        : current,
    'completed',
  );
const supplierView = (order: mongoose.HydratedDocument<OrderDocument>, supplierId: string) => {
  const fulfillment = order.fulfillments.find(
    (item) => item.supplierId.toString() === supplierId,
  );
  return {
    _id: order.id,
    orderNumber: order.orderNumber,
    currency: order.currency,
    status: fulfillment?.status,
    version: fulfillment?.version,
    statusUpdatedAt: fulfillment?.statusUpdatedAt,
    events: fulfillment?.events ?? [],
    lines: order.lines.filter((line) => line.supplierId.toString() === supplierId),
    subtotal: order.lines
      .filter((line) => line.supplierId.toString() === supplierId)
      .reduce((sum, line) => sum + line.subtotal, 0),
    shippingAddress: order.shippingAddress,
    createdAt: order.createdAt,
    updatedAt: order.updatedAt,
  };
};
const sendError = (
  error: unknown,
  response: import('express').Response,
  next: import('express').NextFunction,
) => {
  if (error instanceof ZodError)
    return response.status(422).json({
      error: { code: 'VALIDATION_ERROR', message: error.issues[0]?.message },
    });
  next(error);
};

export const buyerOrderRouter = Router();
buyerOrderRouter.use(authenticate, authorize('buyer'));
buyerOrderRouter.get('/', async (request, response, next) => {
  try {
    const { page, limit } = pageInput(request.query);
    const filter: Record<string, unknown> = { buyerId: request.auth!.userId };
    const status = String(request.query.status ?? '');
    if (fulfillmentStatuses.includes(status as FulfillmentStatus)) filter.status = status;
    if (request.query.view === 'current') filter.status = mongoose.trusted({ $ne: 'completed' });
    if (request.query.view === 'previous') filter.status = 'completed';
    const countFilter = { ...filter };
    if (request.query.view === 'current') countFilter.status = mongoose.trusted({ $ne: 'completed' });
    const [items, total] = await Promise.all([
      Order.find({ ...filter }).sort({ createdAt: -1 }).skip((page - 1) * limit).limit(limit),
      Order.countDocuments(countFilter),
    ]);
    response.json({
      items: items.map((order) => ({ ...order.toObject(), status: aggregateStatus(order) })),
      pagination: { page, limit, total, pages: Math.ceil(total / limit) },
    });
  } catch (error) { next(error); }
});
buyerOrderRouter.get('/:orderNumber', async (request, response, next) => {
  try {
    const order = await Order.findOne({
      buyerId: request.auth!.userId,
      orderNumber: request.params.orderNumber,
    });
    if (!order) return response.status(404).json({ error: { code: 'ORDER_NOT_FOUND', message: 'Order not found' } });
    response.json({ order: { ...order.toObject(), status: aggregateStatus(order) } });
  } catch (error) { next(error); }
});

export const supplierOrderRouter = Router();
supplierOrderRouter.use(authenticate, authorize('supplier'));
supplierOrderRouter.get('/dashboard', async (request, response, next) => {
  try {
    const supplierId = new mongoose.Types.ObjectId(request.auth!.userId);
    const [products, orders] = await Promise.all([
      Product.aggregate([
        { $match: { supplierId } },
        { $group: { _id: null, products: { $sum: 1 }, totalStock: { $sum: '$stock' }, availableProducts: { $sum: { $cond: ['$available', 1, 0] } }, lowStock: { $sum: { $cond: [{ $lte: ['$stock', 10] }, 1, 0] } } } },
      ]),
      Order.aggregate([
        { $unwind: '$fulfillments' },
        { $match: { 'fulfillments.supplierId': supplierId } },
        { $group: { _id: null, incomingOrders: { $sum: 1 }, activeOrders: { $sum: { $cond: [{ $ne: ['$fulfillments.status', 'completed'] }, 1, 0] } }, completedOrders: { $sum: { $cond: [{ $eq: ['$fulfillments.status', 'completed'] }, 1, 0] } } } },
      ]),
    ]);
    response.json({ summary: { products: 0, totalStock: 0, availableProducts: 0, lowStock: 0, incomingOrders: 0, activeOrders: 0, completedOrders: 0, ...products[0], ...orders[0], _id: undefined } });
  } catch (error) { next(error); }
});
supplierOrderRouter.get('/', async (request, response, next) => {
  try {
    const { page, limit } = pageInput(request.query);
    const supplierId = request.auth!.userId;
    const match: Record<string, unknown> = { supplierId: new mongoose.Types.ObjectId(supplierId) };
    const status = String(request.query.status ?? '');
    if (fulfillmentStatuses.includes(status as FulfillmentStatus)) match.status = status;
    const filter = () => ({ fulfillments: mongoose.trusted({ $elemMatch: { ...match } }) });
    const [items, total] = await Promise.all([
      Order.find(filter()).sort({ createdAt: -1 }).skip((page - 1) * limit).limit(limit),
      Order.countDocuments(filter()),
    ]);
    response.json({ items: items.map((order) => supplierView(order, supplierId)), pagination: { page, limit, total, pages: Math.ceil(total / limit) } });
  } catch (error) { next(error); }
});
supplierOrderRouter.get('/:orderNumber', async (request, response, next) => {
  try {
    const supplierId = request.auth!.userId;
    const order = await Order.findOne({ orderNumber: request.params.orderNumber, 'fulfillments.supplierId': supplierId });
    if (!order) return response.status(404).json({ error: { code: 'ORDER_NOT_FOUND', message: 'Order not found' } });
    response.json({ order: supplierView(order, supplierId) });
  } catch (error) { next(error); }
});
supplierOrderRouter.patch('/:orderNumber/status', async (request, response, next) => {
  try {
    const input = transitionSchema.parse(request.body);
    const supplierId = request.auth!.userId;
    const session = await mongoose.startSession();
    let result: ReturnType<typeof supplierView> | undefined;
    try {
      await session.withTransaction(async () => {
        const order = await Order.findOne({ orderNumber: request.params.orderNumber, 'fulfillments.supplierId': supplierId }).session(session);
        if (!order) return;
        const fulfillment = order.fulfillments.find((item) => item.supplierId.toString() === supplierId)!;
        if (fulfillment.version !== input.version)
          throw Object.assign(new Error('This order was updated elsewhere. Refresh and try again.'), { status: 409, code: 'STALE_ORDER' });
        if (nextStatus[fulfillment.status] !== input.status)
          throw Object.assign(new Error(fulfillment.status === 'completed' ? 'Completed orders cannot be changed.' : `The next permitted status is ${nextStatus[fulfillment.status]}.`), { status: 409, code: 'INVALID_TRANSITION' });
        fulfillment.status = input.status;
        fulfillment.version += 1;
        fulfillment.statusUpdatedAt = new Date();
        fulfillment.events.push({ status: input.status, actorId: new mongoose.Types.ObjectId(supplierId), actorRole: 'supplier', occurredAt: new Date() });
        order.status = aggregateStatus(order);
        await order.save({ session });
        result = supplierView(order, supplierId);
      });
    } finally { await session.endSession(); }
    if (!result) return response.status(404).json({ error: { code: 'ORDER_NOT_FOUND', message: 'Order not found' } });
    response.json({ order: result });
  } catch (error) {
    const known = error as { status?: number; code?: string; message?: string };
    if (known.status) return response.status(known.status).json({ error: { code: known.code, message: known.message } });
    sendError(error, response, next);
  }
});
