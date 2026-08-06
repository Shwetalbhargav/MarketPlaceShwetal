import { MongoMemoryReplSet } from 'mongodb-memory-server';
import { createApp } from '../app.js';
import { connectDatabase, disconnectDatabase } from '../config/database.js';
import { setImageStorageForTests } from '../features/products/storage.js';

const mongo = await MongoMemoryReplSet.create({ replSet: { count: 1 } });
await connectDatabase(mongo.getUri());
setImageStorageForTests({
  upload: async (_buffer, options) => ({ secureUrl: 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=', publicId: `e2e/${options.filename}`, width: 1, height: 1 }),
  remove: async () => undefined,
});
const server = createApp().listen(4000, '127.0.0.1');
const close = async () => {
  server.closeIdleConnections();
  server.closeAllConnections();
  await new Promise<void>((resolve) => server.close(() => resolve()));
  await disconnectDatabase();
  await mongo.stop();
  process.exit(0);
};
process.once('SIGINT', close);
process.once('SIGTERM', close);
