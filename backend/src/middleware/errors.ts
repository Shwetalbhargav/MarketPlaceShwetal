import type { ErrorRequestHandler, RequestHandler } from 'express';
import { logger } from '../lib/logger.js';

export const notFoundHandler: RequestHandler = (request, response) => {
  response
    .status(404)
    .json({
      error: {
        code: 'NOT_FOUND',
        message: `Route ${request.method} ${request.path} was not found`,
      },
    });
};

export const errorHandler: ErrorRequestHandler = (
  error: unknown,
  _request,
  response,
  _next,
) => {
  logger.error({ err: error }, 'Unhandled request error');
  response
    .status(500)
    .json({
      error: {
        code: 'INTERNAL_SERVER_ERROR',
        message: 'An unexpected error occurred',
      },
    });
};
