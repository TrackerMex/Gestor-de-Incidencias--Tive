import { describe, test, before, after, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { createServer } from 'node:http';
import type { AddressInfo } from 'node:net';
import { fileURLToPath } from 'node:url';
import { Client, Pool } from 'pg';
import { createScratchDb, dropScratchDb, runDbMigrate, scratchDatabaseUrl } from '@/db/test-helpers.ts';
import { aliasHookArgs } from '@/test-support/alias-hook-args.ts';
import { restSample, restSampleText } from '@/test-support/rest-samples.ts';
import type { FetchFn } from '@/tive-api/infrastructure/tive-transport.ts';
import { runBackfillReadingLocations } from './backfill-reading-locations.ts';

const databaseUrl = process.env.DATABASE_URL ?? '';
const dbUrl = scratchDatabaseUrl('location-backfill');
const BASE = 'https://tive.fixture.test/public/v3';
const SECRET = 'secreto-ficticio-del-relleno';
const script = fileURLToPath(new URL('./backfill-reading-locations.ts', import.meta.url));

let pool: Pool;

before(async () => {
  assert.notEqual(databaseUrl, '', 'define DATABASE_URL (pnpm test:integration la lee de .env)');
  await createScratchDb(dbUrl);
  assert.equal(runDbMigrate(dbUrl), 0);
  pool = new Pool({ connectionString: dbUrl });
});

after(async () => {
  await pool.end();
  await dropScratchDb(dbUrl);
});

afterEach(async () => {
  await pool.query(`DELETE FROM readings`);
});

const ENV: Readonly<Record<string, string>> = {
  DATABASE_URL: dbUrl,
  TIVE_READ_ONLY: 'true',
  TIVE_CLIENT_ID: 'cid',
  TIVE_CLIENT_SECRET: SECRET,
  TIVE_ACCOUNT_ID: '7',
  TIVE_API_BASE_URL: BASE,
};

const seed = async (
  deviceId: string,
  entryTime: string,
  shipmentId: string | null,
  source: 'api' | 'webhook',
): Promise<void> => {
  await pool.query(
    `INSERT INTO readings (device_id, entry_time, shipment_id, source, temperature_celsius, raw)
     VALUES ($1, $2, $3, $4, 5, '{"origen": true}')`,
    [deviceId, entryTime, shipmentId, source],
  );
};

const snapshot = async (): Promise<unknown[]> =>
  (await pool.query(`SELECT * FROM readings ORDER BY device_id, entry_time`)).rows;

const total = async (): Promise<number> =>
  Number(((await pool.query(`SELECT count(*) AS n FROM readings`)).rows[0] as { n: string }).n);

/** Transporte falso: token y `trackerData` según `serve`; registra cada petición. */
const transport = (serve: (url: URL) => Response) => {
  const urls: URL[] = [];
  const fetchFn: FetchFn = (url) => {
    const parsed = new URL(url);
    urls.push(parsed);
    if (parsed.pathname.endsWith('/authenticate')) {
      return Promise.resolve(Response.json({ access_token: 'tok', expires_in: 3600 }));
    }
    return Promise.resolve(serve(parsed));
  };
  return { urls, fetchFn };
};

const run = async (argv: string[], fetchFn: FetchFn) => {
  const out: string[] = [];
  const err: string[] = [];
  const code = await runBackfillReadingLocations({
    argv,
    env: ENV,
    out: (line) => out.push(line),
    err: (line) => err.push(line),
    fetchFn,
    clock: { now: () => Date.now(), sleep: () => Promise.resolve() },
  });
  assert.equal(out.length, 1, `una línea JSON en stdout: ${err.join(' | ')}`);
  return { code, summary: JSON.parse(out[0] ?? '{}') as Record<string, unknown>, raw: out[0] ?? '', err };
};

/** Señales `{}` emitidas durante `work`, con un NOTIFY centinela para no depender de esperas. */
const signalsDuring = async (work: () => Promise<unknown>): Promise<number> => {
  const listener = new Client({ connectionString: dbUrl });
  await listener.connect();
  try {
    const payloads: string[] = [];
    let seen: () => void = () => {};
    const sentinel = new Promise<void>((resolve, reject) => {
      const timer = setTimeout(() => reject(new Error('sin centinela')), 8000);
      seen = () => {
        clearTimeout(timer);
        resolve();
      };
    });
    listener.on('notification', (message) => {
      if (message.payload === 'centinela') seen();
      else payloads.push(String(message.payload ?? ''));
    });
    await listener.query(`LISTEN "dashboard_invalidate"`);
    await work();
    await pool.query(`SELECT pg_notify('dashboard_invalidate', 'centinela')`);
    await sentinel;
    return payloads.filter((payload) => payload === '{}').length;
  } finally {
    await listener.end();
  }
};

/** Puntos en la forma real de `trackerData` (sintéticos, para casos que la muestra no cubre). */
const realShapePoint = (deviceId: string, measurementTime: string, located: boolean) => ({
  deviceId,
  measurementTime,
  light: 1,
  ...(located
    ? { coordinates: { latitude: 19.43, longitude: -99.13 }, location: 'Calle sintética', locationMethod: 'gps' }
    : {}),
});

describe('R11 (#24): relleno de ubicaciones contra Postgres con un transporte falso', () => {
  test('con la muestra real completa las filas api pendientes sin insertar ni tocar la fila webhook', async () => {
    await seed('muestra-201', '2025-11-04T15:26:02Z', 'muestra-200', 'api');
    await seed('muestra-201', '2025-11-04T15:28:57Z', 'muestra-200', 'api');
    await seed('muestra-201', '2025-11-04T17:00:00Z', 'muestra-200', 'webhook');
    const webhookBefore = (await pool.query(`SELECT * FROM readings WHERE source = 'webhook'`)).rows;
    const count = await total();
    const tive = transport(() => new Response(restSampleText('shipment-tracker-data.json'), { status: 200 }));
    const result = await run(['--max-requests=10'], tive.fetchFn);
    assert.equal(result.code, 0);
    assert.deepEqual(result.summary, {
      mode: 'run',
      status: 'ok',
      shipmentsPlanned: 1,
      shipmentsProcessed: 1,
      shipmentsFailed: 0,
      rowsFilled: 1,
      rowsStillMissing: 1,
      readingsWithoutShipment: 0,
      requests: 2,
      failures: {},
      httpStatuses: { 'POST /authenticate 200': 1, 'GET /Shipments/{shipmentId}/trackerData 200': 1 },
      rejectedRequests: 0,
    });
    // Ventana explícita: min(entry_time) − 1 min y max(entry_time) + 1 min de las filas pendientes.
    const tracker = tive.urls.filter((url) => url.pathname.endsWith('/trackerData'));
    assert.equal(tracker.length, 1);
    assert.equal(tracker[0]?.pathname, '/public/v3/Shipments/muestra-200/trackerData');
    assert.equal(tracker[0]?.searchParams.get('Start'), '2025-11-04T15:25:02Z');
    assert.equal(tracker[0]?.searchParams.get('End'), '2025-11-04T15:29:57Z');
    assert.equal(await total(), count);
    const rows = (
      await pool.query(
        `SELECT entry_time, source, latitude, longitude, location_address, location_method, raw
         FROM readings WHERE source = 'api' ORDER BY entry_time`,
      )
    ).rows as Array<Record<string, unknown>>;
    assert.deepEqual(
      rows.map((row) => [row['latitude'], row['longitude'], row['location_address'], row['location_method']]),
      [
        [null, null, null, null],
        ['10.002', '-20.002', 'muestra-204', 'wifi'],
      ],
    );
    assert.deepEqual(rows[1]?.['raw'], (restSample('shipment-tracker-data.json') as { data: unknown[] }).data[1]);
    assert.deepEqual((await pool.query(`SELECT * FROM readings WHERE source = 'webhook'`)).rows, webhookBefore);
    assert.equal(
      (await pool.query(`SELECT count(*) AS n FROM readings WHERE entry_time = '2025-11-04T18:59:38Z'`)).rows[0].n,
      '0',
      'el punto que la base no tiene no se inserta',
    );
    assert.doesNotMatch(result.raw + result.err.join(''), /muestra-|10\.002|20\.002|wifi/);
    assert.doesNotMatch(result.raw + result.err.join(''), new RegExp(SECRET));
  });

  test('una fila webhook que choca con un punto con ubicación queda intacta', async () => {
    await seed('D-SINT', '2026-12-05T10:00:00Z', 'S-SINT', 'api');
    await seed('D-SINT', '2026-12-05T10:15:00Z', 'S-SINT', 'webhook');
    const before = await snapshot();
    const tive = transport(() =>
      Response.json({
        data: [
          realShapePoint('D-SINT', '2026-12-05T10:00:00Z', true),
          realShapePoint('D-SINT', '2026-12-05T10:15:00Z', true),
        ],
      }),
    );
    const result = await run(['--max-requests=10'], tive.fetchFn);
    assert.equal(result.code, 0);
    assert.equal(result.summary['rowsFilled'], 1);
    const after = (await snapshot()) as Array<Record<string, unknown>>;
    assert.equal(after[0]?.['location_address'], 'Calle sintética');
    assert.deepEqual(after[1], (before as Array<Record<string, unknown>>)[1]);
  });

  test('--dry-run muestra el plan sin hacer peticiones ni escribir, también como proceso', async () => {
    await seed('D-PLAN', '2026-12-05T10:00:00Z', 'S-PLAN', 'api');
    await seed('D-PLAN', '2026-12-05T11:00:00Z', 'S-PLAN', 'api');
    await seed('D-PLAN', '2026-12-05T12:00:00Z', null, 'api');
    const before = await snapshot();
    const tive = transport(() => Response.json({ data: [] }));
    const result = await run(['--dry-run'], tive.fetchFn);
    assert.equal(result.code, 0);
    assert.deepEqual(result.summary, {
      mode: 'dry-run',
      shipments: 1,
      readings: 2,
      readingsWithoutShipment: 1,
      pagesPerShipment: [1],
      estimatedPages: 1,
      estimatedRequests: 2,
    });
    assert.deepEqual(tive.urls, []);
    assert.deepEqual(await snapshot(), before);

    // Como proceso: sin TIVE_READ_ONLY ni --max-requests, con una base de Tive local que cuenta visitas.
    let hits = 0;
    const server = createServer((_req, res) => {
      hits += 1;
      res.writeHead(500).end();
    });
    await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
    try {
      const port = (server.address() as AddressInfo).port;
      const child = spawn(process.execPath, [...aliasHookArgs, script, '--', '--dry-run'], {
        stdio: ['ignore', 'pipe', 'pipe'],
        env: {
          PATH: process.env.PATH ?? '',
          DATABASE_URL: dbUrl,
          TIVE_CLIENT_ID: 'cid',
          TIVE_CLIENT_SECRET: SECRET,
          TIVE_ACCOUNT_ID: '7',
          TIVE_API_BASE_URL: `http://127.0.0.1:${port}/public/v3`,
        },
      });
      let stdout = '';
      let stderr = '';
      child.stdout.on('data', (chunk: Buffer) => (stdout += chunk.toString()));
      child.stderr.on('data', (chunk: Buffer) => (stderr += chunk.toString()));
      const code = await new Promise<number | null>((resolve) => child.on('close', resolve));
      assert.equal(code, 0, stderr);
      assert.doesNotMatch(stderr, /ERR_MODULE_NOT_FOUND/);
      assert.equal((JSON.parse(stdout.trim()) as Record<string, unknown>)['estimatedRequests'], 2);
      assert.equal(hits, 0);
    } finally {
      await new Promise<void>((resolve) => server.close(() => resolve()));
    }
    assert.deepEqual(await snapshot(), before);
  });
});

describe('R12 (#24): el tope corta el relleno sin escribir el envío en curso', () => {
  test('con tope 3 y un envío que necesita 4 páginas se despachan 3 y la fila queda igual', async () => {
    await seed('D-PAG', '2026-12-05T10:00:00Z', 'S-PAG', 'api');
    const before = await snapshot();
    let page = 0;
    const tive = transport((url) => {
      page += 1;
      return Response.json({
        data: [realShapePoint('D-PAG', '2026-12-05T10:00:00Z', true)],
        ...(page < 4 ? { next: `${url.origin}${url.pathname}?PageNumber=${page + 1}` } : {}),
      });
    });
    const result = await run(['--max-requests=3'], tive.fetchFn);
    assert.equal(result.code, 2);
    assert.equal(result.summary['status'], 'budget_exhausted');
    assert.equal(result.summary['requests'], 3);
    assert.equal(tive.urls.length, 3);
    assert.deepEqual(await snapshot(), before);
  });
});

describe('R13 (#24): atomicidad por envío, señales, fallos parciales e idempotencia', () => {
  test('un envío con 404 queda intacto, el otro se completa con una señal y la repetición no cambia nada', async () => {
    await seed('D-404', '2026-12-01T10:00:00Z', 'S-404', 'api');
    await seed('D-OK', '2026-12-02T10:00:00Z', 'S-OK', 'api');
    await seed('D-OK', '2026-12-02T10:15:00Z', 'S-OK', 'api');
    await seed('D-OK', '2026-12-02T10:30:00Z', 'S-OK', 'api');
    const tive = transport((url) =>
      url.pathname.includes('/S-404/')
        ? new Response('', { status: 404 })
        : Response.json({
            data: [
              realShapePoint('D-OK', '2026-12-02T10:00:00Z', true),
              realShapePoint('D-OK', '2026-12-02T10:15:00Z', true),
              realShapePoint('D-OK', '2026-12-02T10:30:00Z', false),
            ],
          }),
    );
    let first: Awaited<ReturnType<typeof run>> | undefined;
    assert.equal(
      await signalsDuring(async () => {
        first = await run(['--max-requests=20'], tive.fetchFn);
      }),
      1,
    );
    assert.equal(first?.code, 2);
    assert.equal(first.summary['status'], 'partial');
    assert.equal(first.summary['shipmentsFailed'], 1);
    assert.equal(first.summary['shipmentsProcessed'], 1);
    assert.equal(first.summary['rowsFilled'], 2);
    assert.deepEqual(first.summary['failures'], { 'GET /Shipments/{shipmentId}/trackerData 404': 1 });
    const rows = (await pool.query(`SELECT device_id, location_address FROM readings ORDER BY entry_time`)).rows.map(
      (row) => [row.device_id, row.location_address],
    );
    assert.deepEqual(rows, [
      ['D-404', null],
      ['D-OK', 'Calle sintética'],
      ['D-OK', 'Calle sintética'],
      ['D-OK', null],
    ]);
    const afterFirst = await snapshot();

    let second: Awaited<ReturnType<typeof run>> | undefined;
    assert.equal(
      await signalsDuring(async () => {
        second = await run(['--max-requests=20'], tive.fetchFn);
      }),
      0,
    );
    assert.equal(second?.summary['rowsFilled'], 0);
    assert.equal(second.summary['status'], 'partial');
    assert.deepEqual(await snapshot(), afterFirst);
  });
});
