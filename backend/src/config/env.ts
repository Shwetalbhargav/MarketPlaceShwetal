import 'dotenv/config';
import { z } from 'zod';

const nodeEnv = z
  .enum(['development', 'test', 'production'])
  .default('development')
  .parse(process.env.NODE_ENV);

const requiredSecret =
  nodeEnv === 'test'
    ? z.string().min(16).default('test-only-secret-change-me')
    : z.string().min(32);

const envSchema = z.object({
  PORT: z.coerce.number().int().positive().max(65535).default(4000),
  NODE_ENV: z.enum(['development', 'test', 'production']).default(nodeEnv),
  CLIENT_URL: z.string().url().default('http://localhost:5173'),
  CLIENT_URLS: z.string().optional(),
  TRUST_PROXY: z.coerce.number().int().min(0).max(2).default(0),
  API_RATE_LIMIT: z.coerce.number().int().min(10).max(10_000).default(300),
  AUTH_RATE_LIMIT: z.coerce.number().int().min(5).max(1_000).default(20),
  MONGODB_URI:
    nodeEnv === 'test'
      ? z.string().default('mongodb://127.0.0.1:27017/fabricflow-test')
      : z.string().min(1),
  JWT_ACCESS_SECRET: requiredSecret,
  JWT_REFRESH_SECRET: requiredSecret,
  JWT_ACCESS_TTL: z.string().default('15m'),
  JWT_REFRESH_TTL_DAYS: z.coerce.number().int().positive().max(30).default(7),
  COOKIE_NAME: z.string().min(1).default('fabricflow_refresh'),
  CLOUDINARY_CLOUD_NAME: z.string().optional(),
  CLOUDINARY_API_KEY: z.string().optional(),
  CLOUDINARY_API_SECRET: z.string().optional(),
  HF_TOKEN: z.string().optional(),
  HF_MODEL: z.string().default('HuggingFaceH4/zephyr-7b-beta'),
  HF_TIMEOUT_MS: z.coerce.number().int().min(1000).max(30000).default(8000),
  HF_MAX_RETRIES: z.coerce.number().int().min(0).max(2).default(1),
  SEED_SUPPLIER_EMAIL: z.string().email().optional(),
});

const result = envSchema.safeParse(process.env);
if (!result.success) {
  throw new Error(
    `Invalid environment configuration: ${result.error.issues.map((issue) => `${issue.path.join('.')}: ${issue.message}`).join(', ')}`,
  );
}

export const env = result.data;

export const allowedClientOrigins = [
  env.CLIENT_URL,
  ...(env.CLIENT_URLS?.split(',') ?? []),
].map((origin) => new URL(origin.trim()).origin);
