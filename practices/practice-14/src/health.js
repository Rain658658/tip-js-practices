import { Router } from 'express';

export function createHealthRouter({ store, releaseVersion = '0.0.0-local' } = {}) {
  if (!store) {
    throw new TypeError('Для health router требуется store.');
  }
  const router = Router({ caseSensitive: true });

  router.get('/live', (req, res) => {
    res.json({ status: 'ok' });
  });

  router.get('/ready', async (req, res) => {
    let ready = false;
    try {
      ready = (await store.ping()) === true;
    } catch {
      ready = false;
    }
    if (ready) {
      res.json({ status: 'ready', version: releaseVersion });
    } else {
      res.status(503).json({ status: 'not_ready', version: releaseVersion });
    }
  });

  return router;
}