import { createApp } from './app.js';
import { connectDatabase, disconnectDatabase } from './config/database.js';
import { env } from './config/env.js';
import { logger } from './lib/logger.js';

await connectDatabase(env.MONGODB_URI);
const server = createApp().listen(env.PORT, () => {
  logger.info({ port: env.PORT }, 'FabricFlow API listening');
});

let shuttingDown = false;
function shutdown(signal: NodeJS.Signals) {
  if (shuttingDown) return;
  shuttingDown = true;
  logger.info({ signal }, 'Shutting down');
  const forcedShutdown = setTimeout(() => {
    logger.error('Graceful shutdown timed out');
    process.exit(1);
  }, 10_000);
  forcedShutdown.unref();
  server.close(async (error) => {
    try {
      await disconnectDatabase();
      if (error) {
        logger.error({ err: error }, 'Failed to stop HTTP server');
        process.exitCode = 1;
      }
    } finally {
      clearTimeout(forcedShutdown);
    }
  });
}

process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
process.on('uncaughtException', (error) => {
  logger.fatal({ err: error }, 'Uncaught exception');
  shutdown('SIGTERM');
});
process.on('unhandledRejection', (error) => {
  logger.fatal({ err: error }, 'Unhandled rejection');
  shutdown('SIGTERM');
});
