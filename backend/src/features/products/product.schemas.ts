import { z } from 'zod';

const short = z.string().trim().min(1).max(160);
export const productSchema = z
  .object({
    name: short,
    category: short,
    fabricType: short,
    description: z.string().trim().min(20).max(4000),
    colors: z.array(short).min(1).max(30),
    specifications: z.record(
      z.string().trim().min(1).max(80),
      z.string().trim().min(1).max(300),
    ),
    price: z.number().positive().max(10_000_000),
    unit: z.enum(['meter', 'yard', 'piece', 'kilogram']),
    moq: z.number().int().positive().max(1_000_000),
    stock: z.number().int().nonnegative().max(1_000_000),
    available: z.boolean().default(true),
  })
  .strict();
export const productPatchSchema = productSchema.partial();
export const inventorySchema = z
  .object({ adjustment: z.number().int().min(-1_000_000).max(1_000_000) })
  .strict();
export const availabilitySchema = z.object({ available: z.boolean() }).strict();
export const imageMetadataSchema = z.object({
  altText: z.string().trim().min(1).max(200),
  primary: z.coerce.boolean().default(false),
});
