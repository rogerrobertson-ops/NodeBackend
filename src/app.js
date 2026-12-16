import express from 'express';
import helmet from 'helmet';
import cors from 'cors';
import { pinoHttp } from 'pino-http';
import { TaskStore } from './taskStore.js';
import { tasksRouter } from './routes/tasks.js';

/**
 * Builds the Express app. Kept separate from server.js so tests can run it in-process.
 *
 * @param {object} [options]
 * @param {TaskStore} [options.store]  task storage (a fresh in-memory store by default)
 * @param {string[]} [options.corsOrigins]  browser origins allowed to call the API directly
 * @param {import('pino').Logger | false} [options.logger]  request logger, or false to disable
 */
export function createApp({ store = new TaskStore(), corsOrigins = [], logger = false } = {}) {
  const app = express();

  app.disable('x-powered-by');
  app.set('trust proxy', 1); // behind one load balancer or reverse proxy

  if (logger) {
    app.use(pinoHttp({ logger, autoLogging: { ignore: (req) => req.url === '/health' } }));
  }
  app.use(helmet());
  // The frontend normally calls the API through its own /api proxy (same origin, no CORS needed).
  // List extra origins in CORS_ORIGINS only if a browser must call the API directly.
  app.use(cors({ origin: corsOrigins.length > 0 ? corsOrigins : false }));
  app.use(express.json({ limit: '16kb' }));

  app.get('/health', (req, res) => {
    res.json({ status: 'ok', uptimeSeconds: Math.round(process.uptime()) });
  });

  app.use('/api/tasks', tasksRouter(store));

  app.use((req, res) => {
    res.status(404).json({ error: 'Not found', message: `No route for ${req.method} ${req.path}` });
  });

  // Express 5 forwards errors from async handlers here too
  app.use((err, req, res, next) => {
    if (err.type === 'entity.parse.failed') {
      return res.status(400).json({ error: 'Bad request', message: 'Body is not valid JSON' });
    }
    if (err.type === 'entity.too.large') {
      return res.status(413).json({ error: 'Payload too large' });
    }
    if (err.status === 400 && err.errors) {
      return res.status(400).json({ error: 'Validation failed', errors: err.errors });
    }
    (req.log ?? console).error({ err }, 'unhandled error');
    res.status(500).json({ error: 'Internal server error' });
  });

  return app;
}
