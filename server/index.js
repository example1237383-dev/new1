import 'dotenv/config';
import { config } from './config.js';
import { getStore } from './store/index.js';
import { createApp } from './app.js';

async function main() {
  const store = await getStore();
  const app = await createApp({ store });

  const server = app.listen(config.port, '0.0.0.0', () => {
    console.log(`[gvp-attendance] listening on http://0.0.0.0:${config.port}`);
    console.log(`[gvp-attendance] store driver: ${config.storeDriver}`);
  });

  const shutdown = (signal) => {
    console.log(`[gvp-attendance] ${signal} received, closing server`);
    server.close(() => process.exit(0));
    setTimeout(() => process.exit(0), 8000).unref();
  };
  process.on('SIGTERM', () => shutdown('SIGTERM'));
  process.on('SIGINT', () => shutdown('SIGINT'));
}

main().catch((error) => {
  console.error('[gvp-attendance] failed to start', error);
  process.exit(1);
});
