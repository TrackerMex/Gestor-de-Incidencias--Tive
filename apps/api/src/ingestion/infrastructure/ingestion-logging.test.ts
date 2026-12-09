import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { createHmac } from 'node:crypto';
import type { ReceivedDelivery } from '@/ingestion/domain/received-delivery.ts';
import type { IngestionLogEntry } from '@/ingestion/domain/ingestion-log.ts';
import { BothDestinationsFailedError, saveReception } from '@/ingestion/application/save-reception.use-case.ts';
import { FileSpoolStore } from './file-spool.ts';
import { createStdoutIngestionLogger } from './ingestion-logger.ts';
import { ingestionRoutes } from './ingestion.routes.ts';

const SECRET = 'MARKER-SECRET-abc123';
const PAYLOAD_MARKER = 'MARKER-PAYLOAD-<%>';
const DB_MARKER = 'MARKER-DB-FAIL password=s3cr3t user=tive';
const DISK_MARKER = 'MARKER-DISK-FAIL /no/disk';

const sign = (timestamp: string, raw: string): string => {
  const v1 = createHmac('sha256', Buffer.from(SECRET, 'utf8')).update(`${timestamp}.${raw}`, 'utf8').digest('base64');
  return `t=${timestamp},v1=${v1}`;
};

const post = (body: Uint8Array | string | null, headers: Record<string, string>): Request =>
  new Request('http://localhost/', { method: 'POST', headers, body });

const ALLOWED_KEYS = ['receipt_id', 'category', 'httpStatus'].sort();

const assertClosedFields = (logs: IngestionLogEntry[]): void => {
  for (const entry of logs) {
    for (const key of Object.keys(entry)) {
      assert.ok(ALLOWED_KEYS.includes(key), `campo no permitido en logs: ${key}`);
    }
    assert.ok(
      [
        'stored',
        'spooled',
        'rejected_auth',
        'rejected_validation',
        'rejected_limit',
        'disabled',
        'both_failed',
        'recovered',
        'recovery_failed',
        'spool_corrupt',
      ].includes(entry.category),
      `categoría no cerrada: ${entry.category}`,
    );
  }
};

describe('R10: ni respuestas ni logs exponen payload, firma, secretos o errores internos', () => {
  test('rechazos y éxito no filtran marcadores y usan campos cerrados', async () => {
    const logs: IngestionLogEntry[] = [];
    const deps = {
      secret: SECRET,
      maxBodyBytes: 1_048_576,
      ports: {
        store: {
          save: () => Promise.reject(new Error(DB_MARKER)),
        },
        spool: {
          save: () => Promise.reject(new Error(DISK_MARKER)),
          list: () => Promise.resolve({ deliveries: [], corrupt: [] }),
          remove: () => Promise.resolve(),
        },
        log: { log: (entry: IngestionLogEntry) => void logs.push(entry) },
        dbTimeoutMs: 20,
      },
    } as const;
    const route = ingestionRoutes({ ...deps });
    const bodies: string[] = [];

    // 401 con firma que lleva marcador.
    const badSig = `t=2026-12-07 12:00:00Z,v1=${Buffer.from('MARKER-SIG-xyz').toString('base64')}`;
    const r401 = await route.request(post('{"a":1}', { 'x-tive-signature': badSig }));
    bodies.push(await r401.text());

    // 400 con payload que lleva marcador (firmado y luego truncado).
    const marked = `{"m":"${PAYLOAD_MARKER}"}`;
    const r400 = await route.request(
      post(marked.slice(0, 10), { 'x-tive-signature': sign('2026-12-07 12:00:00Z', marked.slice(0, 10)) }),
    );
    bodies.push(await r400.text());

    // 413 con payload que lleva marcador.
    const big = `{"m":"${PAYLOAD_MARKER}","p":"${'x'.repeat(1_048_576)}"}`;
    const r413 = await route.request(post(big, { 'x-tive-signature': sign('2026-12-07 12:00:00Z', big) }));
    bodies.push(await r413.text());

    // 200 con payload que lleva marcador (el store falla → spool falla → 500).
    const r500 = await route.request(post(marked, { 'x-tive-signature': sign('2026-12-07 12:00:00Z', marked) }));
    bodies.push(await r500.text());

    assert.deepEqual([r401.status, r400.status, r413.status, r500.status], [401, 400, 413, 500]);
    const leaked = [...bodies, ...logs.map((entry) => JSON.stringify(entry))].join('\n');
    for (const marker of [PAYLOAD_MARKER, SECRET, 'MARKER-SIG-xyz', DB_MARKER, DISK_MARKER, 's3cr3t', 'password']) {
      assert.equal(leaked.includes(marker), false, `fuga de "${marker}"`);
    }
    assertClosedFields(logs);
  });

  test('el logger a stdout solo escribe campos cerrados', () => {
    const written: string[] = [];
    const original = process.stdout.write;
    process.stdout.write = ((chunk: unknown) => {
      written.push(String(chunk));
      return true;
    }) as typeof process.stdout.write;
    try {
      const log = createStdoutIngestionLogger();
      log.log({ receipt_id: 'r-1', category: 'stored', httpStatus: 200 });
      log.log({ category: 'disabled', httpStatus: 503 });
    } finally {
      process.stdout.write = original;
    }
    assert.equal(written.length, 2);
    const first = JSON.parse(written[0] ?? '') as Record<string, unknown>;
    const second = JSON.parse(written[1] ?? '') as Record<string, unknown>;
    // La lista cerrada de R10 exige la clave literal `receipt_id`.
    assert.deepEqual(first, { receipt_id: 'r-1', category: 'stored', httpStatus: 200 });
    assert.deepEqual(second, { category: 'disabled', httpStatus: 503 });
  });
});

describe('R9: fallo real de ambos destinos traduce a BothDestinationsFailedError', () => {
  test('store caído y spool sobre un archivo (no directorio) → both_failed sin secretos', async () => {
    const dir = await mkdtemp(path.join(tmpdir(), 'tive-spool-r9-'));
    try {
      const filePath = path.join(dir, 'un-archivo');
      await writeFile(filePath, 'x');
      const logs: IngestionLogEntry[] = [];
      const delivery: ReceivedDelivery = {
        receiptId: 'r9-real-fail',
        receivedAt: new Date(),
        rawBody: new TextEncoder().encode('{"a":1}'),
      };
      await assert.rejects(
        saveReception(delivery, {
          store: {
            save: () => Promise.reject(new Error('connection refused')),
          },
          spool: new FileSpoolStore(path.join(filePath, 'dentro')),
          log: { log: (entry: IngestionLogEntry) => void logs.push(entry) },
          dbTimeoutMs: 50,
        }),
        BothDestinationsFailedError,
      );
      assert.deepEqual(logs, [{ receipt_id: 'r9-real-fail', category: 'both_failed', httpStatus: 500 }]);
    } finally {
      await rm(dir, { recursive: true, force: true });
    }
  });
});
