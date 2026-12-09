import { describe, test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { Pool } from 'pg';
import { createDbClient, type DbClient } from '@/db/client.ts';
import { createScratchDb, dropScratchDb, runDbMigrate, scratchDatabaseUrl } from '@/db/test-helpers.ts';
import { createDashboardRoutes } from './dashboard.routes.ts';
import { DrizzleDashboardRepository } from './drizzle-dashboard-repository.ts';
import { DrizzleAlertCatalogRepository } from '@/alert-catalog/infrastructure/drizzle-alert-catalog-repository.ts';
import { RawCustomFieldSeverityReader } from '@/alert-catalog/infrastructure/raw-custom-field-severity-reader.ts';
import { createAlwaysUnavailableFeed, PgChangeFeed } from './pg-change-feed.ts';

const databaseUrl = process.env.DATABASE_URL ?? '';
const dbUrl = scratchDatabaseUrl('dashboard-events');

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

const waitFor = async (cond: () => boolean, label: string, ms = 8000): Promise<void> => {
  const started = performance.now();
  while (!cond()) {
    if (performance.now() - started > ms) throw new Error(`timeout esperando: ${label}`);
    await new Promise((resolve) => setTimeout(resolve, 50));
  }
};

const readEvents = (body: ReadableStream<Uint8Array>): { text: string; stop: () => Promise<void> } => {
  const reader = body.getReader();
  const decoder = new TextDecoder();
  let text = '';
  let stopped = false;
  void (async () => {
    while (!stopped) {
      const { done, value } = await reader.read();
      if (done) break;
      text += decoder.decode(value, { stream: true });
    }
  })();
  return {
    get text() {
      return text;
    },
    stop: async () => {
      stopped = true;
      await reader.cancel().catch(() => {});
    },
  };
};

describe('R9: migración de notificaciones y señales SSE de cambios confirmados', () => {
  test('la migración crea la función y los triggers por sentencia sobre incidents y readings', async () => {
    const { rows: functions } = await pool.query(`SELECT proname FROM pg_proc WHERE proname = 'dashboard_notify'`);
    assert.equal(functions.length, 1);
    const { rows: triggers } = await pool.query(`SELECT tgname FROM pg_trigger WHERE NOT tgisinternal ORDER BY tgname`);
    const names = triggers.map((t) => String((t as Record<string, unknown>)['tgname']));
    for (const expected of [
      'incidents_dashboard_notify_insert',
      'incidents_dashboard_notify_update',
      'incidents_dashboard_notify_delete',
      'readings_dashboard_notify_insert',
      'readings_dashboard_notify_update',
      'readings_dashboard_notify_delete',
    ]) {
      assert.ok(names.includes(expected), `falta trigger ${expected}: ${names.join(',')}`);
    }
    assert.ok(!names.some((n: string) => n.includes('tive_events_raw') || n.includes('alerts_')));
  });

  test('commit emite ready e invalidate con {}; rollback y DO NOTHING sin filas no emiten', async () => {
    const feed = new PgChangeFeed(dbUrl);
    feed.start();
    try {
      await waitFor(() => feed.available, 'canal disponible');
      const server = createDashboardRoutes({
        reader: new DrizzleDashboardRepository(db, {
          repository: new DrizzleAlertCatalogRepository(db),
          overrides: new RawCustomFieldSeverityReader(),
        }),
        feed,
      });
      const res = await server.request('/events');
      assert.equal(res.status, 200);
      assert.match(res.headers.get('content-type') ?? '', /text\/event-stream/);
      assert.ok(res.body !== null);
      const events = readEvents(res.body);
      try {
        await waitFor(() => events.text.includes('event: ready'), 'evento ready');
        assert.ok(events.text.includes('data: {}'));
        // Commit sobre incidents emite al menos un invalidate.
        await pool.query(
          `INSERT INTO incidents (id, status, device_id, opened_at) VALUES ('11111111-1111-4111-8111-111111111111', 'open', 'dev-e', now())`,
        );
        await waitFor(() => events.text.includes('event: invalidate'), 'invalidate tras commit');
        const countAfterCommit = (events.text.match(/event: invalidate/g) ?? []).length;
        // Rollback no emite.
        const client = await pool.connect();
        try {
          await client.query('BEGIN');
          await client.query(
            `INSERT INTO incidents (id, status, device_id, opened_at) VALUES ('22222222-2222-4222-8222-222222222222', 'open', 'dev-e', now())`,
          );
          await client.query('ROLLBACK');
        } finally {
          client.release();
        }
        await new Promise((resolve) => setTimeout(resolve, 500));
        assert.equal((events.text.match(/event: invalidate/g) ?? []).length, countAfterCommit);
        // Lote en la misma transacción emite señal (agrupable en una).
        await pool.query(
          `INSERT INTO readings (device_id, entry_time, temperature_celsius) VALUES ('dev-e', '2026-12-07T20:00:00.000Z', 20), ('dev-e', '2026-12-07T20:00:01.000Z', 21)`,
        );
        await waitFor(
          () => (events.text.match(/event: invalidate/g) ?? []).length > countAfterCommit,
          'invalidate tras lote',
        );
        const countAfterBatch = (events.text.match(/event: invalidate/g) ?? []).length;
        // Sentencia sin filas afectadas no emite.
        await pool.query(
          `INSERT INTO readings (device_id, entry_time, temperature_celsius) VALUES ('dev-e', '2026-12-07T20:00:01.000Z', 21) ON CONFLICT DO NOTHING`,
        );
        await new Promise((resolve) => setTimeout(resolve, 500));
        assert.equal((events.text.match(/event: invalidate/g) ?? []).length, countAfterBatch);
        // Los eventos llevan solo '{}' como datos.
        for (const line of events.text.split('\n')) {
          if (line.startsWith('data:')) assert.equal(line, 'data: {}');
        }
        await pool.query(`DELETE FROM incidents`);
        await pool.query(`DELETE FROM readings`);
      } finally {
        await events.stop();
      }
    } finally {
      await feed.close();
    }
  });

  test('canal indisponible responde 503 y la pérdida cierra el stream liberando la suscripción', async () => {
    const down = createDashboardRoutes({
      reader: new DrizzleDashboardRepository(db, {
        repository: new DrizzleAlertCatalogRepository(db),
        overrides: new RawCustomFieldSeverityReader(),
      }),
      feed: createAlwaysUnavailableFeed(),
    });
    const unavailable = await down.request('/events');
    assert.equal(unavailable.status, 503);
    assert.deepEqual(await unavailable.json(), { code: 'unavailable' });

    let releaseCount = 0;
    const flaky = {
      available: true,
      subscribe: (listener: { onInvalidate(): void; onClose(): void }): (() => void) => {
        setTimeout(() => listener.onClose(), 50);
        return () => {
          releaseCount += 1;
        };
      },
      close: () => Promise.resolve(),
    };
    const server = createDashboardRoutes({
      reader: new DrizzleDashboardRepository(db, {
        repository: new DrizzleAlertCatalogRepository(db),
        overrides: new RawCustomFieldSeverityReader(),
      }),
      feed: flaky,
    });
    const res = await server.request('/events');
    assert.equal(res.status, 200);
    assert.ok(res.body !== null);
    await res.body.cancel().catch(() => {});
    await waitFor(() => releaseCount > 0, 'suscripción liberada');
  });
});
