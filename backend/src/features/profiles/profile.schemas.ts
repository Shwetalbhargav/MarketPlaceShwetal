import { z } from 'zod';

const shortText = z.string().trim().min(1).max(120);
const textList = z.array(shortText).min(1).max(20);
const optionalText = z.string().trim().max(500).optional().default('');

const buyerProfileObject = z
  .object({
    businessType: shortText,
    industry: shortText,
    categoriesOfInterest: textList,
    preferredFabrics: textList,
    typicalOrderQuantity: z.number().int().positive().max(1_000_000),
    budgetMin: z.number().nonnegative().max(1_000_000),
    budgetMax: z.number().positive().max(1_000_000),
    preferences: optionalText,
  })
  .strict();

export const buyerProfileSchema = buyerProfileObject.refine(
  (value) => value.budgetMax >= value.budgetMin,
  {
    message: 'Maximum budget must be at least the minimum budget',
    path: ['budgetMax'],
  },
);

export const supplierProfileSchema = z
  .object({
    businessName: shortText,
    businessType: shortText,
    contactName: shortText,
    phone: z.string().trim().min(7).max(30),
    address: z
      .object({
        street: shortText,
        city: shortText,
        region: shortText,
        postalCode: z.string().trim().min(3).max(20),
        country: shortText,
      })
      .strict(),
    operatingHours: shortText,
    workingDays: z.array(z.enum(['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'])).min(1).max(7),
    categories: textList,
    fabricsOffered: textList,
    defaultMoq: z.number().int().positive().max(1_000_000),
    defaultMoqUnit: z.enum(['meter', 'yard', 'kilogram', 'roll', 'piece']),
    businessInformation: optionalText,
  })
  .strict();

export const buyerProfilePatchSchema = buyerProfileObject.partial();
export const supplierProfilePatchSchema = supplierProfileSchema.partial();
export const onboardingRequestSchema = z
  .object({
    complete: z.boolean().default(false),
    profile: z.record(z.string(), z.unknown()),
  })
  .strict();
