import { describe, test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { Pool } from 'pg';
import { createDbClient, type DbClient } from '@/db/client.ts';
import {
  createScratchDb,
  dropScratchDb,
  runDbMigrate,
  scratchDatabaseUrl,
} from '@/db/test-helpers.ts';
import { DrizzleAlertCatalogRepository } from './drizzle-alert-catalog-repository.ts';
import { DuplicateCatalogEntryError } from '@/alert-catalog/domain/alert-catalog-errors.ts';
import { DEFAULT_CATALOG_ENTRY } from '@/alert-catalog/domain/alert-catalog-types.ts';

const databaseUrl = process.env.DATABASE_URL ?? '';
const dbUrl = scratchDatabaseUrl('alert-catalog-repo');

let pool: Pool;
let db: DbClient;

before(async () => {
  assert.notEqual(databaseUrl, '', 'define DATABASE_URL (pnpm test:integration la lee de .env)');
  await createScratchDb(dbUrl);
  assert.equal(runDbMigrate(dbUrl), 0);
  pool = new Pool({ connectionString: dbUrl });
  db = createDbClient(pool);
});

after(async () => {
  await pool.end();
  await dropScratchDb(dbUrl);
});

/** R3/R10: persistencia del catálogo con materialización idempotente. */
describe('R3: DrizzleAlertCatalogRepository materializa pendientes sin sobrescribir', () => {
  test('ensureDefaultPending inserta el valor por defecto y repetir no lo pisa', async () => {
    const repo = new DrizzleAlertCatalogRepository(db);
    await repo.ensureDefaultPending('tipo-nuevo-xyz');
    const first = await repo.findByAlertType('tipo-nuevo-xyz');
    assert.ok(first !== null);
    assert.equal(first.isDefaultPending, true);
    assert.equal(first.severity, DEFAULT_CATALOG_ENTRY.severity);
    assert.equal(first.responseTargetMinutes, DEFAULT_CATALOG_ENTRY.responseTargetMinutes);
    assert.deepEqual([...first.protocolSteps], [...DEFAULT_CATALOG_ENTRY.protocolSteps]);
    await repo.update('tipo-nuevo-xyz', {
      label: 'Editado',
      severity: 'critica',
      protocolSteps: ['a'],
      responseTargetMinutes: 5,
      isDefaultPending: false,
      updatedByUserId: null,
    });
    await repo.ensureDefaultPending('tipo-nuevo-xyz');
    const kept = await repo.findByAlertType('tipo-nuevo-xyz');
    assert.equal(kept?.severity, 'critica');
    assert.equal(kept?.isDefaultPending, false);
    await pool.query(`DELETE FROM alert_catalog`);
  });

  test('create mapea el duplicado a DuplicateCatalogEntryError sin filtrar', async () => {
    const repo = new DrizzleAlertCatalogRepository(db);
    await repo.create({
      alertType: 'temperature',
      alertTypeId: null,
      label: 'Temperatura',
      severity: 'critica',
      protocolSteps: ['a'],
      responseTargetMinutes: 5,
      isDefaultPending: false,
      updatedByUserId: null,
    });
    await assert.rejects(
      repo.create({
        alertType: 'temperature',
        alertTypeId: null,
        label: 'Otra',
        severity: 'relevante',
        protocolSteps: ['b'],
        responseTargetMinutes: 10,
        isDefaultPending: false,
        updatedByUserId: null,
      }),
      (error: unknown) => {
        assert.match(String((error as Error).name), /DuplicateCatalogEntryError/);
        return true;
      },
    );
    await pool.query(`DELETE FROM alert_catalog`);
  });

  test('findByAlertTypes devuelve el lote y update de inexistente devuelve null', async () => {
    const repo = new DrizzleAlertCatalogRepository(db);
    assert.deepEqual(await repo.findByAlertTypes(['a', 'b']), []);
    assert.equal(
      await repo.update('no-existe', {
        label: 'x',
        severity: 'relevante',
        protocolSteps: ['a'],
        responseTargetMinutes: 10,
        isDefaultPending: false,
        updatedByUserId: null,
      }),
      null,
    );
    await pool.query(`DELETE FROM alert_catalog`);
  });
});
