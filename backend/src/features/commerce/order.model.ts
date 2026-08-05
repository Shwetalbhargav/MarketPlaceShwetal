import { Schema, model, type Types } from 'mongoose';
import { commerceLineSchema, type CommerceLine } from './cart.model.js';

export const fulfillmentStatuses = [
  'pending',
  'accepted',
  'preparing',
  'ready_for_dispatch',
  'completed',
] as const;
export type FulfillmentStatus = (typeof fulfillmentStatuses)[number];
export interface StatusEvent {
  status: FulfillmentStatus;
  actorId: Types.ObjectId;
  actorRole: 'buyer' | 'supplier';
  occurredAt: Date;
}
export interface SupplierFulfillment {
  supplierId: Types.ObjectId;
  status: FulfillmentStatus;
  version: number;
  statusUpdatedAt: Date;
  events: StatusEvent[];
}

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
  status: FulfillmentStatus;
  currency: 'INR';
  lines: CommerceLine[];
  subtotal: number;
  total: number;
  shippingAddress: ShippingAddress;
  fulfillments: SupplierFulfillment[];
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
const statusEventSchema = new Schema<StatusEvent>(
  {
    status: { type: String, enum: fulfillmentStatuses, required: true },
    actorId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    actorRole: { type: String, enum: ['buyer', 'supplier'], required: true },
    occurredAt: { type: Date, required: true },
  },
  { _id: false },
);
const fulfillmentSchema = new Schema<SupplierFulfillment>(
  {
    supplierId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    status: { type: String, enum: fulfillmentStatuses, default: 'pending' },
    version: { type: Number, default: 0, min: 0 },
    statusUpdatedAt: { type: Date, required: true },
    events: { type: [statusEventSchema], required: true },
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
      enum: fulfillmentStatuses,
      default: 'pending',
    },
    currency: { type: String, enum: ['INR'], default: 'INR', immutable: true },
    lines: { type: [commerceLineSchema], required: true, immutable: true },
    subtotal: { type: Number, required: true, immutable: true },
    total: { type: Number, required: true, immutable: true },
    shippingAddress: { type: shippingSchema, required: true, immutable: true },
    fulfillments: { type: [fulfillmentSchema], required: true },
  },
  { timestamps: true },
);
orderSchema.index({ buyerId: 1, idempotencyKey: 1 }, { unique: true });
orderSchema.index({ buyerId: 1, createdAt: -1 });
orderSchema.index({ 'fulfillments.supplierId': 1, createdAt: -1 });
export const Order = model<OrderDocument>('Order', orderSchema);
