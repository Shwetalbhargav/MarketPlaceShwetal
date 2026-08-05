import type { ErrorRequestHandler, RequestHandler } from 'express';
import multer from 'multer';
import { logger } from '../lib/logger.js';

export const notFoundHandler: RequestHandler = (request, response) => {
  response.status(404).json({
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
  if (error instanceof multer.MulterError) {
    response.status(422).json({
      error: {
        code: 'UPLOAD_VALIDATION_ERROR',
        message:
          error.code === 'LIMIT_FILE_SIZE'
            ? 'Each image must be 5 MB or smaller'
            : 'Upload up to five images at a time',
      },
    });
    return;
  }
  logger.error({ err: error }, 'Unhandled request error');
  response.status(500).json({
    error: {
      code: 'INTERNAL_SERVER_ERROR',
      message: 'An unexpected error occurred',
    },
  });
};
