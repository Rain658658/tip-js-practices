import { createApp } from './app.js';
import { readConfig } from './config.js';
import { createPool } from './db.js';
import { createLogger } from './logger.js';
import { createShutdown } from './lifecycle.js';
import { createPostgresStore } from './store.js';

let pool;
let server;
let logger;

try {
  const config = readConfig();
  logger = createLogger({
    level: config.logLevel,
    output: (line) => process.stdout.write(line),
  });
  pool = createPool(config.connectionString);
  const store = createPostgresStore(pool);
  await store.ping();
  const app = createApp({
    store,
    enableDebugReset: config.enableDebugReset,
    logger,
    releaseVersion: config.releaseVersion,
  });
  server = app.listen(config.port, config.host, () => {
    logger.info('server_started', {
      host: config.host,
      port: config.port,
      environment: config.environment,
      releaseVersion: config.releaseVersion,
    });
  });
  server.on('error', (error) => {
    logger.error('server_error', { message: error.message });
    process.exitCode = 1;
  });
  const shutdown = createShutdown({
    server,
    pool,
    logger,
    timeoutMs: 10000,
    getActiveRequests: () => app.locals.activeRequests.count,
  });
  for (const signal of ['SIGINT', 'SIGTERM']) {
    process.once(signal, () => {
      shutdown(signal)
        .then(() => {
          process.exitCode = 0;
        })
        .catch(() => {
          process.exitCode = 1;
        });
    });
  }
} catch (error) {
  if (logger) {
    logger.error('startup_failed', { message: error.message });
  } else {
    console.error(
      JSON.stringify({ level: 'error', event: 'startup_failed', message: error.message }),
    );
  }
  if (pool) {
    await pool.end().catch(() => { });
  }
  process.exitCode = 1;
}