import { Router } from 'express';
import { databaseStatus } from '../../config/database.js';

export const healthRouter = Router();

healthRouter.get('/', (_request, response) => {
  const database = databaseStatus();
  response.status(database === 'connected' ? 200 : 503).json({
    status: database === 'connected' ? 'ok' : 'degraded',
    service: 'fabricflow-api',
    database,
  });
});
