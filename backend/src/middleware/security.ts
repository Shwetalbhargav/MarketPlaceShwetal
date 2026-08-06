import type { RequestHandler } from 'express';
import { rateLimit } from 'express-rate-limit';
import { env } from '../config/env.js';

const unsafeKey = /^(?:\$|__proto__$|prototype$|constructor$)/i;

function containsUnsafeKey(value: unknown): boolean {
  if (!value || typeof value !== 'object') return false;
  if (Array.isArray(value)) return value.some(containsUnsafeKey);
  return Object.entries(value as Record<string, unknown>).some(
    ([key, nested]) => unsafeKey.test(key) || containsUnsafeKey(nested),
  );
}

export const rejectUnsafeInput: RequestHandler = (request, response, next) => {
  if (containsUnsafeKey(request.body) || containsUnsafeKey(request.query)) {
    response.status(400).json({
      error: {
        code: 'UNSAFE_INPUT',
        message: 'The request contains unsupported field names',
      },
    });
    return;
  }
  next();
};

const commonRateLimit = {
  standardHeaders: 'draft-8' as const,
  legacyHeaders: false,
  skip: () => env.NODE_ENV === 'test',
};

export const apiRateLimit = rateLimit({
  ...commonRateLimit,
  windowMs: 15 * 60_000,
  limit: env.API_RATE_LIMIT,
  message: {
    error: { code: 'RATE_LIMITED', message: 'Too many requests; try again later' },
  },
});

export const authRateLimit = rateLimit({
  ...commonRateLimit,
  windowMs: 15 * 60_000,
  limit: env.AUTH_RATE_LIMIT,
  message: {
    error: { code: 'AUTH_RATE_LIMITED', message: 'Too many authentication attempts; try again later' },
  },
});
