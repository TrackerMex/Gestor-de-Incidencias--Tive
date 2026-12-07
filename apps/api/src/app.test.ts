import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { createApp } from './app.ts';
import { CheckHealth } from './health/application/check-health.use-case.ts';
import type { DatabaseHealthProbe } from './health/domain/database-health-probe.ts';

const appWith = (check: DatabaseHealthProbe['check'], timeoutMs = 2000) =>
  createApp({
    checkHealth: new CheckHealth({ check }, { timeoutMs }),
    // Ingesta deshabilitada: los tests de salud no la tocan (la ruta daría 503).
    ingestion: {
      secret: undefined,
      maxBodyBytes: 1_048_576,
      ports: {
        store: { save: () => Promise.reject(new Error('ingesta deshabilitada en test')) },
        spool: {
          save: () => Promise.reject(new Error('ingesta deshabilitada en test')),
          list: () => Promise.resolve({ deliveries: [], corrupt: [] }),
          remove: () => Promise.resolve(),
        },
        log: { log: () => {} },
        dbTimeoutMs: 0,
      },
    },
  });

describe('R4: GET /health con la base arriba responde 200', () => {
  test('200, JSON y cuerpo {"status":"ok","database":"up"}', async () => {
    const res = await appWith(async () => 'up').request('/health');
    assert.equal(res.status, 200);
    assert.match(res.headers.get('content-type') ?? '', /^application\/json/);
    assert.equal(await res.text(), '{"status":"ok","database":"up"}');
  });
});

describe('R5: GET /health con la base caída responde 503 sin filtrar detalles', () => {
  test('503, JSON y cuerpo {"status":"error","database":"down"} si el puerto reporta caída', async () => {
    const res = await appWith(async () => 'down').request('/health');
    assert.equal(res.status, 503);
    assert.match(res.headers.get('content-type') ?? '', /^application\/json/);
    assert.equal(await res.text(), '{"status":"error","database":"down"}');
  });

  test('si la consulta lanza, el cuerpo no incluye el mensaje, host, usuario ni stack', async () => {
    const res = await appWith(async () => {
      throw new Error('password authentication failed for user "tive" at db.internal:5432');
    }).request('/health');
    assert.equal(res.status, 503);
    const body = await res.text();
    assert.equal(body, '{"status":"error","database":"down"}');
    for (const leak of ['password', 'tive', 'db.internal', '5432', 'Error', 'at ']) {
      assert.equal(body.includes(leak), false, `el cuerpo filtra "${leak}"`);
    }
  });
});

describe('R6: GET /health responde 503 antes de HEALTH_DB_TIMEOUT_MS + 1000 ms', () => {
  test('con un puerto que nunca responde y timeout de 200 ms, responde 503 en < 1200 ms', async () => {
    const started = performance.now();
    const res = await appWith(() => new Promise(() => {}), 200).request('/health');
    const elapsed = performance.now() - started;
    assert.equal(res.status, 503);
    assert.equal(await res.text(), '{"status":"error","database":"down"}');
    assert.ok(elapsed < 1200, `tardó ${elapsed} ms`);
  });

  test('con el timeout por defecto (2000 ms) responde 503 en < 3000 ms', async () => {
    const started = performance.now();
    const res = await appWith(() => new Promise(() => {}), 2000).request('/health');
    const elapsed = performance.now() - started;
    assert.equal(res.status, 503);
    assert.ok(elapsed >= 1900 && elapsed < 3000, `tardó ${elapsed} ms`);
  });
});
