import mongoose, { type ClientSession, type Types } from 'mongoose';
import { User } from '../auth/user.model.js';
import { Product } from '../products/product.model.js';
import { Cart, type CommerceLine } from './cart.model.js';

export class CommerceError extends Error {
  constructor(
    public status: number,
    public code: string,
    message: string,
  ) {
    super(message);
  }
}
export const money = (value: number) =>
  Math.round((value + Number.EPSILON) * 100) / 100;

async function publicProduct(
  productId: string | Types.ObjectId,
  session?: ClientSession,
) {
  const product = await Product.findById(productId).session(session ?? null);
  if (!product || !product.available || product.stock <= 0)
    throw new CommerceError(
      409,
      'PRODUCT_UNAVAILABLE',
      'This product is no longer available',
    );
  const supplier = await User.findOne({
    _id: product.supplierId,
    role: 'supplier',
    accountStatus: 'active',
    onboardingComplete: true,
  }).session(session ?? null);
  if (!supplier)
    throw new CommerceError(
      409,
      'PRODUCT_UNAVAILABLE',
      'This product is no longer available',
    );
  return product;
}
export async function snapshotLine(
  productId: string | Types.ObjectId,
  quantity: number,
  session?: ClientSession,
): Promise<CommerceLine> {
  const product = await publicProduct(productId, session);
  if (quantity < product.moq)
    throw new CommerceError(
      422,
      'MOQ_NOT_MET',
      `Minimum order quantity is ${product.moq}`,
    );
  if (quantity > product.stock)
    throw new CommerceError(
      409,
      'INSUFFICIENT_STOCK',
      `Only ${product.stock} ${product.unit} are available`,
    );
  const primary = [...product.images].sort(
    (a, b) => Number(b.primary) - Number(a.primary) || a.order - b.order,
  )[0];
  const unitPrice = money(product.price);
  return {
    productId: product._id,
    supplierId: product.supplierId,
    name: product.name,
    catalogSlug: `${product.slug}-${product._id}`,
    ...(primary
      ? { imageUrl: primary.secureUrl, imageAlt: primary.altText }
      : {}),
    unit: product.unit,
    quantity,
    unitPrice,
    subtotal: money(unitPrice * quantity),
  };
}
export function totals(lines: CommerceLine[]) {
  const subtotal = money(lines.reduce((sum, line) => sum + line.subtotal, 0));
  return { currency: 'INR' as const, subtotal, total: subtotal };
}
export async function refreshedCart(buyerId: string, session?: ClientSession) {
  const cart = await Cart.findOne({ buyerId }).session(session ?? null);
  if (!cart) return { buyerId, lines: [], ...totals([]) };
  const lines: CommerceLine[] = [];
  for (const line of cart.lines)
    lines.push(await snapshotLine(line.productId, line.quantity, session));
  const calculated = totals(lines);
  cart.lines = lines;
  cart.set(calculated);
  await cart.save(session ? { session } : {});
  return cart;
}
export const trustedStock = (quantity: number) =>
  mongoose.trusted({ $gte: quantity });
