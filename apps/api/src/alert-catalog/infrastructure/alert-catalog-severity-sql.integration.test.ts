import { describe, test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { Pool } from 'pg';
import { createDbClient, type DbClient } from '@/db/client.ts';
import { createScratchDb, dropScratchDb, runDbMigrate, scratchDatabaseUrl } from '@/db/test-helpers.ts';
import { DrizzleAlertCatalogRepository } from './drizzle-alert-catalog-repository.ts';
import { RawCustomFieldSeverityReader } from './raw-custom-field-severity-reader.ts';
import { ResolveAlertCatalogEntry } from '@/alert-catalog/application/resolve-alert-catalog.use-case.ts';
import { severitySqlPredicate } from '@/alert-catalog/domain/alert-catalog-severity-sql.ts';

const databaseUrl = process.env.DATABASE_URL ?? '';
const dbUrl = scratchDatabaseUrl('catalog-severity-sql');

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

/** R1/R2: la expresión SQL de #14 equivale a la regla de dominio de #12. */
describe('R1: severitySqlPredicate coincide con ResolveAlertCatalogEntry', () => {
  test('matriz de tipos, raws y catálogo con y sin fila almacenada', async () => {
    await pool.query(
      `INSERT INTO alert_catalog (alert_type, label, severity, protocol_steps, response_target_minutes) VALUES ('TEMP_ALTA', 'Temperatura alta', 'critica', '[]', 30)`,
    );
    const repository = new DrizzleAlertCatalogRepository(db);
    const resolve = (alertType: string | null, raw: unknown): Promise<string | null> =>
      new ResolveAlertCatalogEntry(repository, new RawCustomFieldSeverityReader())
        .execute({ alertType, raw })
        .then((resolved) => resolved.severity);

    const cases: Array<{ alertType: string | null; raw: unknown }> = [
      { alertType: 'TEMP_ALTA', raw: {} },
      { alertType: 'TEMP_ALTA', raw: { severity: 'ordinaria' } },
      { alertType: 'TEMP_ALTA', raw: { severity: '  CRITICA ' } },
      { alertType: 'TEMP_ALTA', raw: { severity: 'desconocida' } },
      { alertType: 'TEMP_ALTA', raw: { customSeverity: 'relevante' } },
      { alertType: 'TEMP_ALTA', raw: { custom_severity: 'Relevante' } },
      { alertType: 'TEMP_ALTA', raw: { Severity: 'ordinaria' } },
      { alertType: 'TEMP_ALTA', raw: { severity: 5 } },
      { alertType: 'TEMP_ALTA', raw: { severity: null } },
      { alertType: 'TEMP_ALTA', raw: 'texto' },
      { alertType: 'TEMP_ALTA', raw: null },
      { alertType: 'TIPO_NUEVO_XYZ', raw: {} },
      { alertType: 'TIPO_NUEVO_XYZ', raw: { severity: 'ordinaria' } },
      { alertType: 'OTRO_NUEVO', raw: { nested: { severity: 'critica' } } },
      { alertType: null, raw: { severity: 'critica' } },
    ];
    for (const { alertType, raw } of cases) {
      const expected = await resolve(alertType, raw);
      const { rows } = await pool.query(`SELECT ${severitySqlPredicate('($1::text)', '($2::jsonb)')} AS severity`, [
        alertType,
        JSON.stringify(raw),
      ]);
      assert.deepEqual(
        (rows[0] as Record<string, unknown>)['severity'] ?? null,
        expected,
        JSON.stringify({ alertType, raw }),
      );
    }
  });
});
