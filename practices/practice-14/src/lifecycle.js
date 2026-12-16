export function createShutdown({
  server,
  pool,
  logger,
  timeoutMs = 10000,
  getActiveRequests,
} = {}) {
  let pending = null;

  const run = async (signal) => {
    const startedAt = Date.now();
    const deadline = startedAt + timeoutMs;
    logger.info('shutdown', { signal, phase: 'start' });

    let timer;
    const timeout = new Promise((_, reject) => {
      timer = setTimeout(() => {
        reject(new Error(`Shutdown превысил таймаут ${timeoutMs} мс`));
      }, timeoutMs);
    });

    const work = (async () => {
      if (server) {
        await new Promise((resolve, reject) => {
          server.close((error) => (error ? reject(error) : resolve()));
        });
      }
      if (typeof getActiveRequests === 'function') {
        while (getActiveRequests() > 0) {
          if (Date.now() >= deadline) {
            throw new Error(`Shutdown превысил таймаут ${timeoutMs} мс`);
          }
          await new Promise((resolve) => setTimeout(resolve, 5));
        }
      }
      if (pool) {
        await pool.end();
      }
      const durationMs = Date.now() - startedAt;
      logger.info('shutdown', { signal, phase: 'complete', durationMs });
      return { signal, durationMs };
    })();

    try {
      return await Promise.race([work, timeout]);
    } catch (error) {
      logger.error('shutdown', { signal, phase: 'failed', message: error.message });
      throw error;
    } finally {
      clearTimeout(timer);
    }
  };

  return function shutdown(signal) {
    if (!pending) {
      pending = run(signal);
    }
    return pending;
  };
}