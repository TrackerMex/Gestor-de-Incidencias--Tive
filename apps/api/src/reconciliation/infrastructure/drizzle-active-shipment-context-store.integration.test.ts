import { describe, test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { Pool } from 'pg';
import { createDbClient, type DbClient } from '@/db/client.ts';
import { createScratchDb, dropScratchDb, runDbMigrate, scratchDatabaseUrl } from '@/db/test-helpers.ts';
import { DrizzleActiveShipmentContextStore } from './drizzle-active-shipment-context-store.ts';
import type { ActiveShipmentSnapshot } from '@/reconciliation/domain/reconciliation-types.ts';

const databaseUrl = process.env.DATABASE_URL ?? '';
const dbUrl = scratchDatabaseUrl('reconciliation-context');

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

const snapshot = (observedAt: string, shipmentId = 'S1'): ActiveShipmentSnapshot => ({
  accountId: '7',
  observedAt: new Date(observedAt),
  shipments: [
    {
      shipmentId,
      publicShipmentId: 'P1',
      startedAt: null,
      devices: [{ deviceId: 'D1', activeSince: new Date(observedAt), transmissionIntervalMinutes: 15 }],
      devicesUnknown: false,
    },
  ],
});

/** R10: instantánea persistida por cuenta, atómica y legible para #8. */
describe('R10: el contexto de envíos activos se publica y relee por cuenta', () => {
  test('antes de la primera publicación el lector devuelve ausencia', async () => {
    const store = new DrizzleActiveShipmentContextStore(db);
    assert.equal(await store.loadSnapshot(), null);
  });

  test('guardar reemplaza la fila de forma atómica (una fila por cuenta)', async () => {
    const store = new DrizzleActiveShipmentContextStore(db);
    await store.saveSnapshot(snapshot('2026-12-08T00:00:00.000Z'));
    await store.saveSnapshot(snapshot('2026-12-08T01:00:00.000Z', 'S2'));
    const read = await store.loadSnapshot();
    assert.deepEqual(read?.observedAt, new Date('2026-12-08T01:00:00.000Z'));
    assert.deepEqual(
      read?.shipments.map((s) => s.shipmentId),
      ['S2'],
    );
    assert.equal(read?.shipments[0]?.devices[0]?.transmissionIntervalMinutes, 15);
    const count = await pool.query(`SELECT COUNT(*) AS n FROM reconciliation_active_shipment_context`);
    assert.equal((count.rows[0] as Record<string, unknown>)['n'], '1');
    await pool.query(`DELETE FROM reconciliation_active_shipment_context`);
  });

  test('una lista completa vacía se guarda como tal', async () => {
    const store = new DrizzleActiveShipmentContextStore(db);
    await store.saveSnapshot({ accountId: '7', observedAt: new Date('2026-12-08T02:00:00.000Z'), shipments: [] });
    assert.deepEqual(await store.loadSnapshot(), {
      accountId: '7',
      observedAt: new Date('2026-12-08T02:00:00.000Z'),
      shipments: [],
    });
    await pool.query(`DELETE FROM reconciliation_active_shipment_context`);
  });
});
