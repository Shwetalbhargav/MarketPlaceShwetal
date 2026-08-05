import { Router } from 'express';
import mongoose from 'mongoose';
import { ZodError } from 'zod';
import { authenticate, authorize } from '../auth/auth.middleware.js';
import { Product } from '../products/product.model.js';
import { Cart } from './cart.model.js';
import {
  checkoutSchema,
  cartItemSchema,
  quantitySchema,
} from './commerce.schemas.js';
import {
  CommerceError,
  refreshedCart,
  snapshotLine,
  totals,
  trustedStock,
} from './commerce.service.js';
import { Order, type OrderDocument } from './order.model.js';

export const cartRouter = Router();
export const checkoutRouter = Router();
for (const router of [cartRouter, checkoutRouter])
  router.use(authenticate, authorize('buyer'));

const handle = (
  error: unknown,
  response: import('express').Response,
  next: import('express').NextFunction,
) => {
  if (error instanceof CommerceError)
    return response.status(error.status).json({
      error: { code: error.code, message: error.message },
    });
  if (error instanceof ZodError)
    return response.status(422).json({
      error: {
        code: 'VALIDATION_ERROR',
        message: 'Please correct the highlighted fields',
        fields: Object.fromEntries(
          error.issues.map((issue) => [issue.path.join('.'), issue.message]),
        ),
      },
    });
  next(error);
};

cartRouter.get('/', async (request, response, next) => {
  try {
    const cart = await Cart.findOne({ buyerId: request.auth!.userId });
    response.json({
      cart: cart ?? {
        buyerId: request.auth!.userId,
        lines: [],
        ...totals([]),
      },
    });
  } catch (error) {
    next(error);
  }
});
cartRouter.post('/items', async (request, response, next) => {
  try {
    const input = cartItemSchema.parse(request.body);
    const line = await snapshotLine(input.productId, input.quantity);
    const cart =
      (await Cart.findOne({ buyerId: request.auth!.userId })) ??
      new Cart({ buyerId: request.auth!.userId });
    const index = cart.lines.findIndex(
      (item) => item.productId.toString() === input.productId,
    );
    if (index >= 0) cart.lines[index] = line;
    else cart.lines.push(line);
    cart.set(totals(cart.lines));
    await cart.save();
    response.status(index >= 0 ? 200 : 201).json({ cart });
  } catch (error) {
    handle(error, response, next);
  }
});
cartRouter.patch('/items/:productId', async (request, response, next) => {
  try {
    const { quantity } = quantitySchema.parse(request.body);
    const cart = await Cart.findOne({ buyerId: request.auth!.userId });
    const index = cart?.lines.findIndex(
      (item) => item.productId.toString() === request.params.productId,
    );
    if (!cart || index === undefined || index < 0)
      return response.status(404).json({
        error: { code: 'CART_ITEM_NOT_FOUND', message: 'Cart item not found' },
      });
    cart.lines[index] = await snapshotLine(request.params.productId, quantity);
    cart.set(totals(cart.lines));
    await cart.save();
    response.json({ cart });
  } catch (error) {
    handle(error, response, next);
  }
});
cartRouter.delete('/items/:productId', async (request, response, next) => {
  try {
    const cart = await Cart.findOne({ buyerId: request.auth!.userId });
    if (!cart)
      return response.status(404).json({
        error: { code: 'CART_ITEM_NOT_FOUND', message: 'Cart item not found' },
      });
    const before = cart.lines.length;
    cart.lines = cart.lines.filter(
      (line) => line.productId.toString() !== request.params.productId,
    );
    if (cart.lines.length === before)
      return response.status(404).json({
        error: { code: 'CART_ITEM_NOT_FOUND', message: 'Cart item not found' },
      });
    cart.set(totals(cart.lines));
    await cart.save();
    response.json({ cart });
  } catch (error) {
    next(error);
  }
});
cartRouter.delete('/', async (request, response, next) => {
  try {
    await Cart.updateOne(
      { buyerId: request.auth!.userId },
      { $set: { lines: [], subtotal: 0, total: 0 } },
    );
    response.status(204).send();
  } catch (error) {
    next(error);
  }
});
checkoutRouter.get('/preview', async (request, response, next) => {
  try {
    const cart = await refreshedCart(request.auth!.userId);
    if (!cart.lines.length)
      throw new CommerceError(422, 'EMPTY_CART', 'Your cart is empty');
    response.json({ preview: cart });
  } catch (error) {
    handle(error, response, next);
  }
});
checkoutRouter.post('/orders', async (request, response, next) => {
  const key = request.header('Idempotency-Key');
  if (!key || key.length < 8 || key.length > 128)
    return response.status(422).json({
      error: {
        code: 'IDEMPOTENCY_KEY_REQUIRED',
        message: 'A valid Idempotency-Key header is required',
      },
    });
  try {
    const { shippingAddress } = checkoutSchema.parse(request.body);
    const existing = await Order.findOne({
      buyerId: request.auth!.userId,
      idempotencyKey: key,
    });
    if (existing) return response.json({ order: existing, duplicate: true });
    const session = await mongoose.startSession();
    let placed: mongoose.HydratedDocument<OrderDocument> | null = null;
    let duplicate = false;
    try {
      await session.withTransaction(async () => {
        const prior = await Order.findOne({
          buyerId: request.auth!.userId,
          idempotencyKey: key,
        }).session(session);
        if (prior) {
          placed = prior;
          duplicate = true;
          return;
        }
        const cart = await refreshedCart(request.auth!.userId, session);
        if (!cart.lines.length)
          throw new CommerceError(422, 'EMPTY_CART', 'Your cart is empty');
        const orderId = new mongoose.Types.ObjectId();
        const orderNumber = `FF-${new Date().toISOString().slice(0, 10).replaceAll('-', '')}-${orderId.toString().slice(-8).toUpperCase()}`;
        const created = await Order.create(
          [
            {
              _id: orderId,
              buyerId: request.auth!.userId,
              orderNumber,
              idempotencyKey: key,
              lines: cart.lines,
              ...totals(cart.lines),
              shippingAddress,
              fulfillments: [
                ...new Map(
                  cart.lines.map((line) => [line.supplierId.toString(), line.supplierId]),
                ).values(),
              ].map((supplierId) => ({
                supplierId,
                status: 'pending',
                version: 0,
                statusUpdatedAt: new Date(),
                events: [{
                  status: 'pending',
                  actorId: new mongoose.Types.ObjectId(request.auth!.userId),
                  actorRole: 'buyer',
                  occurredAt: new Date(),
                }],
              })),
            },
          ],
          { session },
        );
        placed = created[0]!;
        for (const line of cart.lines) {
          const updated = await Product.updateOne(
            {
              _id: line.productId,
              available: true,
              stock: trustedStock(line.quantity),
            },
            { $inc: { stock: -line.quantity } },
            { session },
          );
          if (updated.modifiedCount !== 1)
            throw new CommerceError(
              409,
              'INSUFFICIENT_STOCK',
              `${line.name} no longer has enough stock`,
            );
        }
        await Cart.updateOne(
          { buyerId: request.auth!.userId },
          { $set: { lines: [], subtotal: 0, total: 0 } },
          { session },
        );
      });
    } finally {
      await session.endSession();
    }
    if (!placed)
      throw new CommerceError(
        409,
        'CHECKOUT_CONFLICT',
        'Checkout could not be completed',
      );
    response.status(duplicate ? 200 : 201).json({ order: placed, duplicate });
  } catch (error) {
    if ((error as { code?: number }).code === 11000) {
      const existing = await Order.findOne({
        buyerId: request.auth!.userId,
        idempotencyKey: key,
      });
      if (existing) return response.json({ order: existing, duplicate: true });
    }
    handle(error, response, next);
  }
});

