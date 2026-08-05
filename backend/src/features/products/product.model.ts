import { Schema, model, type Types } from 'mongoose';

export interface ProductImage {
  secureUrl: string;
  publicId: string;
  altText: string;
  width: number;
  height: number;
  primary: boolean;
  order: number;
}
export interface ProductDocument {
  supplierId: Types.ObjectId;
  name: string;
  slug: string;
  category: string;
  fabricType: string;
  description: string;
  colors: string[];
  specifications: Map<string, string>;
  price: number;
  unit: 'meter' | 'yard' | 'piece' | 'kilogram';
  moq: number;
  stock: number;
  available: boolean;
  images: ProductImage[];
  createdAt: Date;
  updatedAt: Date;
}
const imageSchema = new Schema<ProductImage>(
  {
    secureUrl: { type: String, required: true },
    publicId: { type: String, required: true },
    altText: { type: String, required: true },
    width: { type: Number, required: true },
    height: { type: Number, required: true },
    primary: { type: Boolean, default: false },
    order: { type: Number, required: true },
  },
  { _id: false },
);
const schema = new Schema<ProductDocument>(
  {
    supplierId: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    name: { type: String, required: true, trim: true },
    slug: { type: String, required: true },
    category: { type: String, required: true, index: true },
    fabricType: { type: String, required: true, index: true },
    description: { type: String, required: true },
    colors: { type: [String], required: true },
    specifications: { type: Map, of: String, default: {} },
    price: { type: Number, required: true, min: 0 },
    unit: {
      type: String,
      enum: ['meter', 'yard', 'piece', 'kilogram'],
      required: true,
    },
    moq: { type: Number, required: true, min: 1 },
    stock: { type: Number, required: true, min: 0, index: true },
    available: { type: Boolean, default: true, index: true },
    images: { type: [imageSchema], default: [] },
  },
  { timestamps: true },
);
schema.index({ supplierId: 1, slug: 1 }, { unique: true });
schema.index({ supplierId: 1, updatedAt: -1 });
schema.index({ name: 'text', description: 'text', fabricType: 'text' });
// Public discovery narrows visibility first, then applies common catalog filters/sorts.
schema.index({ available: 1, stock: 1, category: 1, fabricType: 1, price: 1 });
schema.index({ available: 1, stock: 1, updatedAt: -1 });
export const Product = model<ProductDocument>('Product', schema);
