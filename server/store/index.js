import { config } from '../config.js';
import { createJsonStore } from './json-store.js';
import { createMongoStore } from './mongo-store.js';

let storePromise = null;

async function initStore() {
  const driver = config.storeDriver;
  if (driver === 'mongo') {
    if (!config.mongoUri) {
      console.warn('[store] STORE_DRIVER=mongo but MONGODB_URI is not set — using local JSON store instead.');
      return createJsonStore({ file: config.dataFile });
    }
    try {
      const store = await createMongoStore(config.mongoUri);
      console.log('[store] connected to MongoDB via Mongoose');
      return store;
    } catch (error) {
      console.error('[store] MongoDB connection failed:', error.message);
      console.error('[store] falling back to the local JSON store so the app stays usable.');
      return createJsonStore({ file: config.dataFile });
    }
  }
  if (driver === 'memory') {
    return createJsonStore({ memoryOnly: true });
  }
  return createJsonStore({ file: config.dataFile });
}

export function getStore() {
  if (!storePromise) storePromise = initStore();
  return storePromise;
}

export async function resetStore() {
  storePromise = null;
}
