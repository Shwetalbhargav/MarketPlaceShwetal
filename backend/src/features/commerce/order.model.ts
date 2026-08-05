import { Schema, model, type Types } from 'mongoose';
import { commerceLineSchema, type CommerceLine } from './cart.model.js';

export interface ShippingAddress {
  recipient: string;
  company?: string;
  line1: string;
  line2?: string;
  city: string;
  state: string;
  postalCode: string;
  country: string;
  phone: string;
}
export interface OrderDocument {
  buyerId: Types.ObjectId;
  orderNumber: string;
  idempotencyKey: string;
  status: 'placed';
  currency: 'INR';
  lines: CommerceLine[];
  subtotal: number;
  total: number;
  shippingAddress: ShippingAddress;
  createdAt: Date;
  updatedAt: Date;
}
const shippingSchema = new Schema<ShippingAddress>(
  {
    recipient: { type: String, required: true },
    company: String,
    line1: { type: String, required: true },
    line2: String,
    city: { type: String, required: true },
    state: { type: String, required: true },
    postalCode: { type: String, required: true },
    country: { type: String, required: true },
    phone: { type: String, required: true },
  },
  { _id: false },
);
const orderSchema = new Schema<OrderDocument>(
  {
    buyerId: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    orderNumber: {
      type: String,
      required: true,
      unique: true,
      immutable: true,
    },
    idempotencyKey: {
      type: String,
      required: true,
      immutable: true,
      select: false,
    },
    status: {
      type: String,
      enum: ['placed'],
      default: 'placed',
      immutable: true,
    },
    currency: { type: String, enum: ['INR'], default: 'INR', immutable: true },
    lines: { type: [commerceLineSchema], required: true, immutable: true },
    subtotal: { type: Number, required: true, immutable: true },
    total: { type: Number, required: true, immutable: true },
    shippingAddress: { type: shippingSchema, required: true, immutable: true },
  },
  { timestamps: true },
);
orderSchema.index({ buyerId: 1, idempotencyKey: 1 }, { unique: true });
orderSchema.index({ buyerId: 1, createdAt: -1 });
export const Order = model<OrderDocument>('Order', orderSchema);
