import { z } from 'zod';

export const cartItemSchema = z
  .object({
    productId: z.string().regex(/^[a-f\d]{24}$/i),
    quantity: z.number().int().positive().max(1_000_000),
  })
  .strict();
export const quantitySchema = z
  .object({
    quantity: z.number().int().positive().max(1_000_000),
  })
  .strict();
const text = z.string().trim().min(1).max(160);
export const checkoutSchema = z
  .object({
    shippingAddress: z
      .object({
        recipient: text,
        company: z.string().trim().max(160).optional(),
        line1: text,
        line2: z.string().trim().max(200).optional(),
        city: text,
        state: text,
        postalCode: z.string().trim().min(3).max(20),
        country: text,
        phone: z.string().trim().min(7).max(30),
      })
      .strict(),
  })
  .strict();
