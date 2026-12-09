import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { CONFIG_ENV_VARS, ConfigError, loadConfig } from './config.ts';

describe('R1: la configuración del worker expone el tamaño de lote', () => {
  test('WORKER_BATCH_SIZE por defecto es 100 y respeta valores válidos', () => {
    assert.equal(loadConfig({ DATABASE_URL: 'postgres://x' }).worker.batchSize, 100);
    assert.equal(loadConfig({ DATABASE_URL: 'postgres://x', WORKER_BATCH_SIZE: '10' }).worker.batchSize, 10);
  });

  test('WORKER_BATCH_SIZE inválido lanza ConfigError nombrando la variable', () => {
    assert.throws(
      () => loadConfig({ DATABASE_URL: 'postgres://x', WORKER_BATCH_SIZE: 'muchos' }),
      (error: unknown) => {
        assert.ok(error instanceof ConfigError);
        assert.match(error.message, /WORKER_BATCH_SIZE/);
        return true;
      },
    );
  });
});

describe('R8: la configuración del worker expone el tope de reintentos', () => {
  test('WORKER_MAX_ATTEMPTS por defecto es 5 y respeta valores válidos', () => {
    assert.equal(loadConfig({ DATABASE_URL: 'postgres://x' }).worker.maxAttempts, 5);
    assert.equal(loadConfig({ DATABASE_URL: 'postgres://x', WORKER_MAX_ATTEMPTS: '1' }).worker.maxAttempts, 1);
  });

  test('WORKER_MAX_ATTEMPTS inválido lanza ConfigError nombrando la variable', () => {
    assert.throws(
      () => loadConfig({ DATABASE_URL: 'postgres://x', WORKER_MAX_ATTEMPTS: '0' }),
      (error: unknown) => {
        assert.ok(error instanceof ConfigError);
        assert.match(error.message, /WORKER_MAX_ATTEMPTS/);
        return true;
      },
    );
  });
});

describe('R11: la configuración del worker expone habilitado e intervalo', () => {
  test('WORKER_ENABLED por defecto es true y WORKER_POLL_INTERVAL_MS por defecto es 5000', () => {
    const worker = loadConfig({ DATABASE_URL: 'postgres://x' }).worker;
    assert.equal(worker.enabled, true);
    assert.equal(worker.pollIntervalMs, 5000);
  });

  test('WORKER_ENABLED=false deshabilita y el intervalo respeta valores válidos', () => {
    const worker = loadConfig({
      DATABASE_URL: 'postgres://x',
      WORKER_ENABLED: 'false',
      WORKER_POLL_INTERVAL_MS: '1000',
    }).worker;
    assert.equal(worker.enabled, false);
    assert.equal(worker.pollIntervalMs, 1000);
  });

  test('WORKER_ENABLED inválido lanza ConfigError nombrando la variable', () => {
    assert.throws(
      () => loadConfig({ DATABASE_URL: 'postgres://x', WORKER_ENABLED: 'quizás' }),
      (error: unknown) => {
        assert.ok(error instanceof ConfigError);
        assert.match(error.message, /WORKER_ENABLED/);
        return true;
      },
    );
  });

  test('las variables del worker están en CONFIG_ENV_VARS', () => {
    for (const name of ['WORKER_ENABLED', 'WORKER_POLL_INTERVAL_MS', 'WORKER_BATCH_SIZE', 'WORKER_MAX_ATTEMPTS']) {
      assert.ok((CONFIG_ENV_VARS as readonly string[]).includes(name), `${name} falta en CONFIG_ENV_VARS`);
    }
  });
});
