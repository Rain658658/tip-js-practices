import assert from 'node:assert/strict';
import test from 'node:test';
import { createShutdown } from '../../src/lifecycle.js';

function makeLogger() {
    const events = [];
    return {
        events,
        logger: {
            debug: (event, fields) => events.push({ level: 'debug', event, ...fields }),
            info: (event, fields) => events.push({ level: 'info', event, ...fields }),
            warn: (event, fields) => events.push({ level: 'warn', event, ...fields }),
            error: (event, fields) => events.push({ level: 'error', event, ...fields }),
        },
    };
}

test('shutdown прекращает приём запросов, закрывает pool и пишет итоговый лог', async () => {
    const calls = [];
    const server = {
        close: (callback) => {
            calls.push('server.close');
            callback();
        },
    };
    const pool = {
        end: async () => {
            calls.push('pool.end');
        },
    };
    const { events, logger } = makeLogger();
    const shutdown = createShutdown({ server, pool, logger, timeoutMs: 1000 });
    await shutdown('SIGTERM');
    assert.deepEqual(calls, ['server.close', 'pool.end']);
    const complete = events.find((entry) => entry.phase === 'complete');
    assert.ok(complete, 'должно быть итоговое событие');
    assert.equal(complete.signal, 'SIGTERM');
});

test('повторный shutdown возвращает тот же promise и не закрывает ресурсы дважды', async () => {
    let serverCloses = 0;
    let poolEnds = 0;
    const server = {
        close: (callback) => {
            serverCloses += 1;
            setTimeout(callback, 5);
        },
    };
    const pool = {
        end: async () => {
            poolEnds += 1;
        },
    };
    const { logger } = makeLogger();
    const shutdown = createShutdown({ server, pool, logger, timeoutMs: 1000 });
    const first = shutdown('SIGINT');
    const second = shutdown('SIGTERM');
    assert.equal(first, second);
    await first;
    assert.equal(serverCloses, 1);
    assert.equal(poolEnds, 1);
});

test('shutdown завершается ошибкой после ограниченного таймаута', async () => {
    const server = { close: () => { } };
    const pool = { end: async () => { } };
    const { logger } = makeLogger();
    const shutdown = createShutdown({ server, pool, logger, timeoutMs: 20 });
    await assert.rejects(() => shutdown('SIGTERM'), /таймаут/i);
});