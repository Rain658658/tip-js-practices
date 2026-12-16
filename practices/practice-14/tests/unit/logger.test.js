import assert from 'node:assert/strict';
import { EventEmitter } from 'node:events';
import test from 'node:test';
import { createLogger, requestLogger } from '../../src/logger.js';

function capture() {
    const lines = [];
    return { lines, output: (line) => lines.push(line) };
}

test('logger пишет одну JSON-запись с обязательными полями', () => {
    const { lines, output } = capture();
    const logger = createLogger({
        level: 'info',
        output,
        clock: () => new Date('2026-01-02T03:04:05.000Z'),
    });
    logger.info('http_request', {
        requestId: 'r1',
        method: 'GET',
        path: '/api/tasks',
        status: 200,
        durationMs: 4.2,
    });
    assert.equal(lines.length, 1);
    assert.ok(lines[0].endsWith('\n'));
    const record = JSON.parse(lines[0]);
    assert.deepEqual(record, {
        timestamp: '2026-01-02T03:04:05.000Z',
        level: 'info',
        event: 'http_request',
        requestId: 'r1',
        method: 'GET',
        path: '/api/tasks',
        status: 200,
        durationMs: 4.2,
    });
});

test('logger отбрасывает события ниже настроенного уровня', () => {
    const { lines, output } = capture();
    const logger = createLogger({ level: 'warn', output, clock: () => new Date(0) });
    logger.debug('d', {});
    logger.info('i', {});
    logger.warn('w', {});
    logger.error('e', {});
    assert.equal(lines.length, 2);
    assert.equal(JSON.parse(lines[0]).level, 'warn');
    assert.equal(JSON.parse(lines[1]).level, 'error');
});

test('logger скрывает password, authorization, cookie и connectionString', () => {
    const { lines, output } = capture();
    const logger = createLogger({ level: 'debug', output, clock: () => new Date(0) });
    logger.info('secret', {
        password: 'p',
        Authorization: 'Bearer token',
        Cookie: 'sid=1',
        connectionString: 'postgresql://u:p@h/db',
        nested: { Password: 'q', safe: 'ok' },
        list: [{ cookie: 'abc' }],
    });
    const text = lines[0];
    assert.ok(!text.includes('Bearer token'));
    assert.ok(!text.includes('sid=1'));
    assert.ok(!text.includes('postgresql://u:p@h/db'));
    const record = JSON.parse(text);
    assert.equal(record.password, '[REDACTED]');
    assert.equal(record.Authorization, '[REDACTED]');
    assert.equal(record.Cookie, '[REDACTED]');
    assert.equal(record.connectionString, '[REDACTED]');
    assert.equal(record.nested.Password, '[REDACTED]');
    assert.equal(record.nested.safe, 'ok');
    assert.equal(record.list[0].cookie, '[REDACTED]');
});

test('requestLogger возвращает X-Request-Id и фиксирует метод, путь, статус и durationMs', () => {
    const { lines, output } = capture();
    const logger = createLogger({ level: 'info', output, clock: () => new Date(0) });
    const times = [100, 104.2];
    let cursor = 0;
    const middleware = requestLogger({
        logger,
        createRequestId: () => 'req-42',
        clock: () => times[cursor++],
    });
    const req = { method: 'GET', originalUrl: '/api/tasks?q=secret', headers: {} };
    const res = new EventEmitter();
    res.statusCode = 200;
    const headers = {};
    res.setHeader = (name, value) => {
        headers[name.toLowerCase()] = value;
    };
    let nextCalled = false;
    middleware(req, res, () => {
        nextCalled = true;
    });
    assert.equal(nextCalled, true);
    assert.equal(headers['x-request-id'], 'req-42');
    res.emit('finish');
    assert.equal(lines.length, 1);
    const record = JSON.parse(lines[0]);
    assert.equal(record.requestId, 'req-42');
    assert.equal(record.method, 'GET');
    assert.equal(record.path, '/api/tasks');
    assert.equal(record.status, 200);
    assert.equal(record.durationMs, 4.2);
});