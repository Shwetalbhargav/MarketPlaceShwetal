import { z } from 'zod';

const email = z
  .string()
  .trim()
  .email()
  .max(254)
  .transform((value) => value.toLowerCase());
const password = z
  .string()
  .min(12)
  .max(128)
  .regex(/[a-z]/, 'Must include a lowercase letter')
  .regex(/[A-Z]/, 'Must include an uppercase letter')
  .regex(/[0-9]/, 'Must include a number');

export const registerSchema = z
  .object({ email, password, role: z.enum(['buyer', 'supplier']) })
  .strict();
export const loginSchema = z
  .object({ email, password: z.string().min(1).max(128) })
  .strict();
export const emailSchema = z.object({ email }).strict();
export const tokenSchema = z
  .object({ token: z.string().min(32).max(256) })
  .strict();
export const resetSchema = tokenSchema.extend({ password });
