import assert from 'node:assert/strict';
import test from 'node:test';
import { createApp } from '../../src/app.js';
import { createShutdown } from '../../src/lifecycle.js';
import { createFakeStore } from '../support/fake-store.js';
import { request, startServer } from '../support/http.js';

test('вариант 6: счётчик активных запросов растёт во время запроса и возвращается к нулю', async () => {
    const base = createFakeStore();
    let release;
    const gate = new Promise((resolve) => {
        release = resolve;
    });
    const store = {
        ...base,
        async listTasks(filters) {
            await gate;
            return base.listTasks(filters);
        },
    };
    const app = createApp({ store });
    const running = await startServer(app);
    try {
        const pending = request(running.origin, '/api/tasks');
        for (let i = 0; i < 100 && app.locals.activeRequests.count === 0; i += 1) {
            await new Promise((resolve) => setTimeout(resolve, 5));
        }
        assert.equal(app.locals.activeRequests.count, 1);
        release();
        const { response } = await pending;
        assert.equal(response.status, 200);
        assert.equal(app.locals.activeRequests.count, 0);
    } finally {
        await running.close();
    }
});

test('вариант 6: shutdown ждёт, пока счётчик активных запросов не станет нулём', async () => {
    let active = 1;
    const server = { close: (callback) => callback() };
    const pool = { end: async () => { } };
    const events = [];
    const logger = {
        debug() { },
        warn() { },
        error: (event, fields) => events.push({ level: 'error', event, ...fields }),
        info: (event, fields) => events.push({ level: 'info', event, ...fields }),
    };
    const shutdown = createShutdown({
        server,
        pool,
        logger,
        timeoutMs: 500,
        getActiveRequests: () => active,
    });
    let done = false;
    const pending = shutdown('SIGTERM').then(() => {
        done = true;
    });
    await new Promise((resolve) => setTimeout(resolve, 30));
    assert.equal(done, false);
    active = 0;
    await pending;
    assert.equal(done, true);
    assert.ok(events.some((entry) => entry.phase === 'complete'));
});