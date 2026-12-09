import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { CheckHealth } from './check-health.use-case.ts';
import type { DatabaseHealthProbe } from '@/health/domain/database-health-probe.ts';

const probe = (check: DatabaseHealthProbe['check']): DatabaseHealthProbe => ({ check });

describe('R4: la base responde → la salud reporta la base arriba', () => {
  test('devuelve database "up" cuando el puerto responde "up"', async () => {
    const useCase = new CheckHealth(
      probe(async () => 'up'),
      { timeoutMs: 2000 },
    );
    assert.deepEqual(await useCase.execute(), { database: 'up' });
  });
});

describe('R5: la base no es alcanzable o la consulta falla → base caída', () => {
  test('devuelve database "down" cuando el puerto responde "down"', async () => {
    const useCase = new CheckHealth(
      probe(async () => 'down'),
      { timeoutMs: 2000 },
    );
    assert.deepEqual(await useCase.execute(), { database: 'down' });
  });

  test('traduce una excepción del puerto a database "down" sin propagarla', async () => {
    const useCase = new CheckHealth(
      probe(async () => {
        throw new Error('connect ECONNREFUSED 10.0.0.1:5432 user=secret');
      }),
      { timeoutMs: 2000 },
    );
    assert.deepEqual(await useCase.execute(), { database: 'down' });
  });
});

describe('R6: la consulta no termina en el timeout → base caída', () => {
  test('devuelve "down" al expirar el timeout aunque el puerto nunca responda', async () => {
    const useCase = new CheckHealth(
      probe(() => new Promise(() => {})),
      { timeoutMs: 50 },
    );
    const started = performance.now();
    assert.deepEqual(await useCase.execute(), { database: 'down' });
    const elapsed = performance.now() - started;
    assert.ok(elapsed >= 45 && elapsed < 1050, `tardó ${elapsed} ms`);
  });

  test('no deja timers pendientes cuando el puerto responde antes del timeout', async () => {
    const useCase = new CheckHealth(
      probe(async () => 'up'),
      { timeoutMs: 60_000 },
    );
    const started = performance.now();
    await useCase.execute();
    // Si el timer quedara vivo, node:test esperaría 60 s al final del archivo.
    assert.ok(performance.now() - started < 1000);
  });
});
