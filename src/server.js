import { pino } from 'pino';
import { createApp } from './app.js';

const logger = pino({ level: process.env.LOG_LEVEL ?? 'info' });
const port = Number(process.env.PORT ?? 3000);
const corsOrigins = (process.env.CORS_ORIGINS ?? '')
  .split(',')
  .map((origin) => origin.trim())
  .filter(Boolean);

const app = createApp({ corsOrigins, logger });

const server = app.listen(port, '0.0.0.0', () => {
  logger.info({ port, corsOrigins }, 'API listening');
});

// Containers are stopped with SIGTERM: finish in-flight requests, then exit
for (const signal of ['SIGTERM', 'SIGINT']) {
  process.on(signal, () => {
    logger.info({ signal }, 'shutting down');
    server.close(() => process.exit(0));
    setTimeout(() => process.exit(1), 10_000).unref();
  });
}
