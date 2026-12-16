import express from 'express';
import { createRouter } from './routes.js';
import { ApiError, errorHandler } from './errors.js';
import { createLogger, requestLogger } from './logger.js';
import { createHealthRouter } from './health.js';

export function createApp({
  store,
  enableDebugReset = false,
  logger = createLogger({ output: () => { } }),
  releaseVersion = '0.0.0-local',
} = {}) {
  if (!store) {
    throw new TypeError('Для приложения требуется хранилище.');
  }
  const app = express();
  app.disable('x-powered-by');
  app.disable('etag');
  app.set('case sensitive routing', true);

  const activeRequests = { count: 0 };
  app.locals.activeRequests = activeRequests;

  app.use(requestLogger({ logger }));

  app.use((req, res, next) => {
    activeRequests.count += 1;
    let released = false;
    const release = () => {
      if (released) {
        return;
      }
      released = true;
      activeRequests.count -= 1;
    };
    res.on('finish', release);
    res.on('close', release);
    next();
  });

  app.use((req, res, next) => {
    res.set({
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Allow-Methods': 'GET, HEAD, POST, PATCH, DELETE, OPTIONS',
      'Access-Control-Allow-Headers': 'Accept, Content-Type',
      'Access-Control-Expose-Headers': 'Location',
      'Cache-Control': 'no-store',
      'X-Content-Type-Options': 'nosniff',
    });
    if (req.method === 'OPTIONS') {
      return res.status(204).end();
    }
    next();
  });

  app.use('/health', createHealthRouter({ store, releaseVersion }));
  app.use('/api', createRouter(store, { enableDebugReset }));
  app.use((req, res, next) => next(new ApiError(404, 'ROUTE_NOT_FOUND', 'Маршрут не найден.')));
  app.use(errorHandler);
  return app;
}