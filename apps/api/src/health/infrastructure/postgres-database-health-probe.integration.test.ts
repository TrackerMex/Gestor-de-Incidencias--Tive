import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { PostgresDatabaseHealthProbe } from './postgres-database-health-probe.ts';

// Nunca se salta: sin DATABASE_URL o sin base alcanzable el test falla (R13).
const databaseUrl = process.env.DATABASE_URL ?? '';

describe('R7: el adaptador Postgres reporta el estado real de la base', () => {
  test('DATABASE_URL está definida para los tests de integración', () => {
    assert.notEqual(databaseUrl, '', 'define DATABASE_URL (pnpm test:integration la lee de .env)');
  });

  test('contra la instancia de docker compose reporta "up"', async () => {
    const probe = new PostgresDatabaseHealthProbe({ connectionString: databaseUrl, timeoutMs: 2000 });
    try {
      assert.equal(await probe.check(), 'up');
    } finally {
      await probe.close();
    }
  });

  test('contra una dirección sin Postgres reporta "down" sin lanzar', async () => {
    const probe = new PostgresDatabaseHealthProbe({
      connectionString: 'postgres://nobody:nothing@127.0.0.1:1/none',
      timeoutMs: 2000,
    });
    try {
      assert.equal(await probe.check(), 'down');
    } finally {
      await probe.close();
    }
  });

  test('contra un host que no responde reporta "down" dentro del timeout', async () => {
    // 10.255.255.1 no es enrutable: la conexión se queda colgada hasta el timeout.
    const probe = new PostgresDatabaseHealthProbe({
      connectionString: 'postgres://nobody:nothing@10.255.255.1:5432/none',
      timeoutMs: 300,
    });
    const started = performance.now();
    try {
      assert.equal(await probe.check(), 'down');
      assert.ok(performance.now() - started < 1300, 'respeta el timeout');
    } finally {
      await probe.close();
    }
  });
});
