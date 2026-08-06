import cors from 'cors';
import cookieParser from 'cookie-parser';
import express from 'express';
import helmet from 'helmet';
import { pinoHttp } from 'pino-http';
import { allowedClientOrigins, env } from './config/env.js';
import { healthRouter } from './features/health/health.routes.js';
import { authRouter } from './features/auth/auth.routes.js';
import { profileRouter } from './features/profiles/profile.routes.js';
import { productRouter } from './features/products/product.routes.js';
import { marketplaceRouter } from './features/marketplace/marketplace.routes.js';
import {
  cartRouter,
  checkoutRouter,
} from './features/commerce/commerce.routes.js';
import { logger } from './lib/logger.js';
import { buyerOrderRouter, supplierOrderRouter } from './features/commerce/order-management.routes.js';
import { errorHandler, notFoundHandler } from './middleware/errors.js';
import { createAiRouter } from './features/ai/ai.routes.js';
import { apiRateLimit, authRateLimit, rejectUnsafeInput } from './middleware/security.js';

export function createApp() {
  const app = express();
  app.set('trust proxy', env.TRUST_PROXY);
  app.disable('x-powered-by');
  app.use(pinoHttp({ logger }));
  app.use(helmet());
  app.use(cors({
    credentials: true,
    origin(origin, callback) {
      if (!origin || allowedClientOrigins.includes(origin)) return callback(null, true);
      return callback(null, false);
    },
  }));
  app.use(express.json({ limit: '100kb' }));
  app.use(cookieParser());
  app.use('/api', apiRateLimit, rejectUnsafeInput);
  app.use('/api/auth', authRateLimit, authRouter);
  app.use('/api/profiles', profileRouter);
  app.use('/api/products', productRouter);
  app.use('/api/marketplace', marketplaceRouter);
  app.use('/api/cart', cartRouter);
  app.use('/api/checkout', checkoutRouter);
  app.use('/api/orders', buyerOrderRouter);
  app.use('/api/supplier/orders', supplierOrderRouter);
  app.use('/api/ai', createAiRouter());
  app.use('/api/health', healthRouter);
  app.use(notFoundHandler);
  app.use(errorHandler);
  return app;
}
