import assert from 'node:assert/strict';
import test from 'node:test';
import { createApp } from '../../src/app.js';
import { createFakeStore } from '../support/fake-store.js';
import { request, startServer } from '../support/http.js';

async function withApi(options, run) {
    const running = await startServer(createApp(options));
    try {
        await run(running.origin);
    } finally {
        await running.close();
    }
}

test('GET /health/live отвечает 200 без обращения к БД', async () => {
    const store = {
        async ping() {
            throw new Error('БД не должна вызываться');
        },
        async listCategories() {
            throw new Error('БД не должна вызываться');
        },
    };
    await withApi({ store, releaseVersion: '1.0.0' }, async (origin) => {
        const { response, body } = await request(origin, '/health/live');
        assert.equal(response.status, 200);
        assert.deepEqual(body, { status: 'ok' });
    });
});

test('GET /health/ready отвечает 200 и version при доступной БД', async () => {
    await withApi({ store: createFakeStore(), releaseVersion: '1.0.0' }, async (origin) => {
        const { response, body } = await request(origin, '/health/ready');
        assert.equal(response.status, 200);
        assert.deepEqual(body, { status: 'ready', version: '1.0.0' });
    });
});

test('GET /health/ready отвечает 503 без деталей при отказе БД', async () => {
    const failingStores = [
        { async ping() { return false; } },
        {
            async ping() {
                throw Object.assign(new Error('postgresql://secret password'), { code: '08006' });
            },
        },
    ];
    for (const store of failingStores) {
        await withApi({ store, releaseVersion: '1.0.0' }, async (origin) => {
            const { response, body } = await request(origin, '/health/ready');
            assert.equal(response.status, 503);
            assert.deepEqual(body, { status: 'not_ready', version: '1.0.0' });
            const text = JSON.stringify(body);
            assert.ok(!text.includes('secret'));
            assert.ok(!text.includes('08006'));
        });
    }
});