import assert from 'node:assert/strict';
import test from 'node:test';
import { readConfig } from '../../src/config.js';

const base = { DATABASE_URL: 'postgresql://x' };

test('readConfig читает API_HOST и отклоняет пробельное значение', () => {
    assert.equal(readConfig({ ...base, API_HOST: '0.0.0.0' }).host, '0.0.0.0');
    assert.equal(readConfig(base).host, '127.0.0.1');
    assert.throws(() => readConfig({ ...base, API_HOST: '   ' }), /API_HOST/);
    assert.throws(() => readConfig({ ...base, API_HOST: 'a b' }), /API_HOST/);
    assert.throws(() => readConfig({ ...base, API_HOST: 'x'.repeat(256) }), /API_HOST/);
});

test('readConfig применяет безопасные значения NODE_ENV, LOG_LEVEL и RELEASE_VERSION', () => {
    const config = readConfig(base);
    assert.equal(config.environment, 'development');
    assert.equal(config.logLevel, 'info');
    assert.equal(config.releaseVersion, '0.0.0-local');
});

test('readConfig отклоняет неизвестные environment, log level и release version', () => {
    assert.throws(() => readConfig({ ...base, NODE_ENV: 'staging' }), /NODE_ENV/);
    assert.throws(() => readConfig({ ...base, LOG_LEVEL: 'verbose' }), /LOG_LEVEL/);
    assert.throws(() => readConfig({ ...base, RELEASE_VERSION: 'v1 0' }), /RELEASE_VERSION/);
    assert.throws(() => readConfig({ ...base, RELEASE_VERSION: 'a'.repeat(65) }), /RELEASE_VERSION/);
    assert.equal(
        readConfig({ ...base, RELEASE_VERSION: '1.2.3-rc_1' }).releaseVersion,
        '1.2.3-rc_1',
    );
});

test('readConfig запрещает ENABLE_DEBUG_RESET=true в production', () => {
    assert.throws(
        () => readConfig({ ...base, NODE_ENV: 'production', ENABLE_DEBUG_RESET: 'true' }),
        /production/i,
    );
    assert.equal(
        readConfig({ ...base, NODE_ENV: 'production', ENABLE_DEBUG_RESET: 'false' }).enableDebugReset,
        false,
    );
});