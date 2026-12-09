import { serve } from '@hono/node-server';
import { randomUUID } from 'node:crypto';
import { mkdtemp, readdir, readFile, rm } from 'node:fs/promises';
import { once } from 'node:events';
import { isDeepStrictEqual } from 'node:util';
import { fileURLToPath } from 'node:url';
import { Pool } from 'pg';
import { createApp } from '@/app.ts';
import { createDbClient } from '@/db/client.ts';
import { runMigrations } from '@/db/migrate.ts';
import { createScratchDb, dropScratchDb, scratchDatabaseUrl } from '@/db/test-helpers.ts';
import { CheckHealth } from '@/health/application/check-health.use-case.ts';
import { DrizzleReceiptStore } from '@/ingestion/infrastructure/drizzle-receipt-store.ts';
import { FileSpoolStore } from '@/ingestion/infrastructure/file-spool.ts';
import type { IngestionLogEntry } from '@/ingestion/domain/ingestion-log.ts';
import { signWebhook } from './webhook-live-send.ts';

const examples = new URL('../../../../docs/payloads/local/', import.meta.url);

export async function exerciseLocalWebhook(secret: string) {
  if (!secret) throw new Error('Falta TIVE_WEBHOOK_SECRET');
  const scratch = scratchDatabaseUrl(`live_${randomUUID().replaceAll('-', '').slice(0, 12)}`);
  if (!['localhost', '127.0.0.1', '[::1]'].includes(new URL(scratch).hostname)) {
    throw new Error('La prueba requiere un Postgres local');
  }
  await createScratchDb(scratch);
  try {
    await runMigrations(scratch);
    const pool = new Pool({ connectionString: scratch, connectionTimeoutMillis: 2_000, statement_timeout: 2_000 });
    try {
      const spool = await mkdtemp(fileURLToPath(new URL('../../node_modules/.webhook-live-', import.meta.url)));
      try {
        let lastEvent: IngestionLogEntry | undefined;
        const app = createApp({
          checkHealth: new CheckHealth({ check: async () => 'up' }, { timeoutMs: 100 }),
          ingestion: {
            secret,
            maxBodyBytes: 1024 * 1024,
            ports: {
              store: new DrizzleReceiptStore(createDbClient(pool)),
              spool: new FileSpoolStore(spool),
              dbTimeoutMs: 2_000,
              log: {
                log: (event) => {
                  lastEvent = event;
                },
              },
            },
          },
        });
        const server = serve({ fetch: app.fetch, port: 0, hostname: '127.0.0.1' });
        try {
          await once(server, 'listening');
          const address = server.address();
          if (!address || typeof address === 'string') throw new Error('Listener local no disponible');
          const post = async (body: Buffer, signature?: string) => {
            const headers = new Headers({ 'content-type': 'application/json' });
            if (signature) headers.set('x-tive-signature', signature);
            const response = await fetch(`http://127.0.0.1:${address.port}/webhooks/tive`, {
              method: 'POST',
              body: new Uint8Array(body),
              headers,
              signal: AbortSignal.timeout(5_000),
            });
            return response.status;
          };
          const accepted: number[] = [];
          for (const name of ['tracker', 'shipment', 'alert']) {
            const body = await readFile(new URL(`${name}.json`, examples));
            const status = await post(body, signWebhook(body, secret));
            if (status !== 200 || lastEvent?.category !== 'stored' || !lastEvent.receipt_id) {
              throw new Error(
                `R1: recepción sin confirmación de Postgres (${status}, ${lastEvent?.category ?? 'sin evento'})`,
              );
            }
            const { rows } = await pool.query('SELECT source, payload FROM tive_events_raw WHERE receipt_id = $1', [
              lastEvent.receipt_id,
            ]);
            if (
              rows.length !== 1 ||
              rows[0].source !== 'webhook' ||
              !isDeepStrictEqual(rows[0].payload, JSON.parse(body.toString('utf8')))
            ) {
              throw new Error('R1: fila ausente o diferente');
            }
            accepted.push(status);
          }
          const body = await readFile(new URL('tracker.json', examples));
          const rejected: number[] = [];
          for (const control of ['unsigned', 'tampered']) {
            const status =
              control === 'unsigned'
                ? await post(body)
                : await post(Buffer.concat([body, Buffer.from(' ')]), signWebhook(body, secret));
            const count = await pool.query('SELECT count(*)::int AS count FROM tive_events_raw');
            if (status !== 401 || count.rows[0].count !== 3 || (await readdir(spool)).length !== 0) {
              throw new Error('R2: rechazo o ausencia de escritura sin confirmar');
            }
            rejected.push(status);
          }
          return { accepted, rejected };
        } finally {
          await new Promise<void>((resolve, reject) => {
            server.close((error) => (error ? reject(error) : resolve()));
          });
        }
      } finally {
        await rm(spool, { recursive: true, force: true });
      }
    } finally {
      await pool.end();
    }
  } finally {
    await dropScratchDb(scratch);
  }
}
