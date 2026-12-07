import { describe, test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { Pool } from 'pg';
import { eq } from 'drizzle-orm';
import { createDbClient, type DbClient } from '../../db/client.ts';
import { alertCatalog } from '../../db/schema.ts';
import {
  createScratchDb,
  dropScratchDb,
  runDbMigrate,
  scratchDatabaseUrl,
} from '../../db/test-helpers.ts';
import { seedAlertCatalog } from './seed-catalog.ts';

const databaseUrl = process.env.DATABASE_URL ?? '';
const dbUrl = scratchDatabaseUrl('alert-catalog-seed');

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

/** R2: el inicializador idempotente inserta las 10 entradas sin pisar ediciones. */
describe('R2: seedAlertCatalog idempotente con valores de la maqueta', () => {
  test('siembra 10 entradas y repetir no duplica ni sobrescribe ediciones', async () => {
    await seedAlertCatalog(db);
    await seedAlertCatalog(db);
    const first = await db.select().from(alertCatalog);
    assert.equal(first.length, 10);
    const temperature = first.find((r) => r.alertType === 'temperature');
    assert.equal(temperature?.severity, 'critica');
    assert.equal(temperature?.responseTargetMinutes, 5);
    assert.ok((temperature?.protocolSteps as unknown[]).length > 0);
    // El admin edita una entrada y el seed posterior la conserva.
    await db
      .update(alertCatalog)
      .set({ severity: 'ordinaria', responseTargetMinutes: 45, isDefaultPending: false })
      .where(eq(alertCatalog.alertType, 'temperature'));
    await seedAlertCatalog(db);
    const second = await db.select().from(alertCatalog);
    assert.equal(second.length, 10);
    const edited = second.find((r) => r.alertType === 'temperature');
    assert.equal(edited?.severity, 'ordinaria');
    assert.equal(edited?.responseTargetMinutes, 45);
    await pool.query(`DELETE FROM alert_catalog`);
  });
});
