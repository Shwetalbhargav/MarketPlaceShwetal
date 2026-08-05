import { Schema, model, type Types } from 'mongoose';

export interface CommerceLine {
  productId: Types.ObjectId;
  supplierId: Types.ObjectId;
  name: string;
  catalogSlug: string;
  imageUrl?: string;
  imageAlt?: string;
  unit: string;
  quantity: number;
  unitPrice: number;
  subtotal: number;
}
export interface CartDocument {
  buyerId: Types.ObjectId;
  currency: 'INR';
  lines: CommerceLine[];
  subtotal: number;
  total: number;
  createdAt: Date;
  updatedAt: Date;
}
export const commerceLineSchema = new Schema<CommerceLine>(
  {
    productId: { type: Schema.Types.ObjectId, ref: 'Product', required: true },
    supplierId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    name: { type: String, required: true },
    catalogSlug: { type: String, required: true },
    imageUrl: String,
    imageAlt: String,
    unit: { type: String, required: true },
    quantity: { type: Number, required: true, min: 1 },
    unitPrice: { type: Number, required: true, min: 0 },
    subtotal: { type: Number, required: true, min: 0 },
  },
  { _id: false },
);
const cartSchema = new Schema<CartDocument>(
  {
    buyerId: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      unique: true,
    },
    currency: { type: String, enum: ['INR'], default: 'INR' },
    lines: { type: [commerceLineSchema], default: [] },
    subtotal: { type: Number, default: 0, min: 0 },
    total: { type: Number, default: 0, min: 0 },
  },
  { timestamps: true },
);
export const Cart = model<CartDocument>('Cart', cartSchema);
