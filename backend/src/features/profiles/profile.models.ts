import { Schema, model, type Types } from 'mongoose';

interface ProfileBase {
  userId: Types.ObjectId;
  completedAt?: Date;
  createdAt: Date;
  updatedAt: Date;
}
export interface BuyerProfileDocument extends ProfileBase {
  businessType?: string;
  industry?: string;
  categoriesOfInterest?: string[];
  preferredFabrics?: string[];
  typicalOrderQuantity?: number;
  budgetMin?: number;
  budgetMax?: number;
  preferences?: string;
}
export interface SupplierProfileDocument extends ProfileBase {
  businessName?: string;
  businessType?: string;
  contactName?: string;
  phone?: string;
  address?: {
    street?: string;
    city?: string;
    region?: string;
    postalCode?: string;
    country?: string;
  };
  operatingHours?: string;
  workingDays?: string[];
  categories?: string[];
  fabricsOffered?: string[];
  defaultMoq?: number;
  defaultMoqUnit?: string;
  businessInformation?: string;
}

const baseOptions = { timestamps: true, discriminatorKey: 'kind' } as const;
const buyerProfileSchema = new Schema<BuyerProfileDocument>(
  {
    userId: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      unique: true,
      index: true,
    },
    businessType: String,
    industry: String,
    categoriesOfInterest: [String],
    preferredFabrics: [String],
    typicalOrderQuantity: Number,
    budgetMin: Number,
    budgetMax: Number,
    preferences: String,
    completedAt: Date,
  },
  baseOptions,
);
const supplierProfileSchema = new Schema<SupplierProfileDocument>(
  {
    userId: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      unique: true,
      index: true,
    },
    businessName: String,
    businessType: String,
    contactName: String,
    phone: String,
    address: {
      street: String,
      city: String,
      region: String,
      postalCode: String,
      country: String,
    },
    operatingHours: String,
    workingDays: [String],
    categories: [String],
    fabricsOffered: [String],
    defaultMoq: Number,
    defaultMoqUnit: String,
    businessInformation: String,
    completedAt: Date,
  },
  baseOptions,
);

export const BuyerProfile = model<BuyerProfileDocument>(
  'BuyerProfile',
  buyerProfileSchema,
);
export const SupplierProfile = model<SupplierProfileDocument>(
  'SupplierProfile',
  supplierProfileSchema,
);
