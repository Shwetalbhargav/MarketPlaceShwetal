import { createApp } from './app.js';
import { connectDatabase, disconnectDatabase } from './config/database.js';
import { env } from './config/env.js';
import { logger } from './lib/logger.js';

await connectDatabase(env.MONGODB_URI);
const server = createApp().listen(env.PORT, () => {
  logger.info({ port: env.PORT }, 'FabricFlow API listening');
});

function shutdown(signal: NodeJS.Signals) {
  logger.info({ signal }, 'Shutting down');
  server.close(async (error) => {
    await disconnectDatabase();
    if (error) {
      logger.error({ err: error }, 'Failed to stop HTTP server');
      process.exitCode = 1;
    }
  });
}

process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
