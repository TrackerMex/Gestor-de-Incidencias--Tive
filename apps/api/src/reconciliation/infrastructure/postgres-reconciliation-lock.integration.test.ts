import { describe, test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { Client } from 'pg';
import { PostgresReconciliationLock } from './postgres-reconciliation-lock.ts';

const databaseUrl = process.env.DATABASE_URL ?? '';

let clientA: Client;
let clientB: Client;

before(async () => {
  assert.notEqual(databaseUrl, '', 'define DATABASE_URL (pnpm test:integration la lee de .env)');
  clientA = new Client({ connectionString: databaseUrl });
  clientB = new Client({ connectionString: databaseUrl });
  await clientA.connect();
  await clientB.connect();
});

after(async () => {
  await clientA.end().catch(() => {});
  await clientB.end().catch(() => {});
});

/** R1: exclusión mutua entre rondas con `pg_try_advisory_lock` y liberación en `finally`. */
describe('R1: el candado exclusivo impide dos rondas simultáneas', () => {
  test('solo un candado adquiere a la vez; al liberar en finally el otro adquiere', async () => {
    const lockA = new PostgresReconciliationLock(clientA);
    const lockB = new PostgresReconciliationLock(clientB);
    assert.equal(await lockA.tryAcquire(), true);
    assert.equal(await lockB.tryAcquire(), false);
    try {
      assert.equal(await lockB.tryAcquire(), false);
    } finally {
      await lockA.release();
    }
    assert.equal(await lockB.tryAcquire(), true);
    await lockB.release();
  });

  test('liberar sin haber adquirido no bloquea al otro candado', async () => {
    const lockA = new PostgresReconciliationLock(clientA);
    const lockB = new PostgresReconciliationLock(clientB);
    await lockA.release();
    assert.equal(await lockB.tryAcquire(), true);
    await lockB.release();
  });
});
