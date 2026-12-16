import { randomUUID } from 'node:crypto';
import { performance } from 'node:perf_hooks';

const LEVELS = { debug: 0, info: 1, warn: 2, error: 3 };
const SECRET_KEY = /password|authorization|cookie|connectionstring/i;

function redact(value) {
  if (Array.isArray(value)) {
    return value.map(redact);
  }
  if (value !== null && typeof value === 'object') {
    const result = {};
    for (const [key, item] of Object.entries(value)) {
      result[key] = SECRET_KEY.test(key) ? '[REDACTED]' : redact(item);
    }
    return result;
  }
  return value;
}

export function createLogger({
  level = 'info',
  output = () => { },
  clock = () => new Date(),
} = {}) {
  if (!Object.hasOwn(LEVELS, level)) {
    throw new Error(`Неизвестный уровень логов: ${level}`);
  }
  const threshold = LEVELS[level];

  const write = (lvl, event, fields = {}) => {
    if (LEVELS[lvl] < threshold) {
      return;
    }
    const moment = clock();
    const timestamp = moment instanceof Date ? moment.toISOString() : new Date(moment).toISOString();
    const record = { timestamp, level: lvl, event, ...redact(fields) };
    output(`${JSON.stringify(record)}\n`);
  };

  return {
    debug: (event, fields) => write('debug', event, fields),
    info: (event, fields) => write('info', event, fields),
    warn: (event, fields) => write('warn', event, fields),
    error: (event, fields) => write('error', event, fields),
  };
}

export function requestLogger({
  logger,
  createRequestId = randomUUID,
  clock = () => performance.now(),
} = {}) {
  if (!logger || typeof logger.info !== 'function') {
    throw new TypeError('requestLogger требует logger.');
  }
  return function requestLoggerMiddleware(req, res, next) {
    const requestId = createRequestId();
    req.requestId = requestId;
    res.setHeader('X-Request-Id', requestId);
    const startedAt = clock();
    res.on('finish', () => {
      const durationMs = Math.round((clock() - startedAt) * 10) / 10;
      const rawPath = req.originalUrl ?? req.url ?? '';
      const path = rawPath.split('?')[0];
      logger.info('http_request', {
        requestId,
        method: req.method,
        path,
        status: res.statusCode,
        durationMs,
      });
    });
    next();
  };
}