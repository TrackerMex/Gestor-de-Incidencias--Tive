import { describe, test, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { spawn, type ChildProcess } from 'node:child_process';
import { createServer } from 'node:http';
import { once } from 'node:events';
import { Pool } from 'pg';
import { fileURLToPath } from 'node:url';
import { aliasHookArgs } from './test-support/alias-hook-args.ts';
import { createScratchDb, dropScratchDb, runDbMigrate, scratchDatabaseUrl } from './db/test-helpers.ts';
import type { OperationsView } from './incidents/application/operations-reader.ts';
import type { TiveLiveView } from './incidents/domain/tive-live.ts';
import { ScryptPasswordHasher } from './auth/infrastructure/scrypt-password-hasher.ts';

const mainPath = fileURLToPath(new URL('./main.ts', import.meta.url));
const SECRET = 'ops-boot-secret-que-supera-32-chars!!';

let child: ChildProcess | undefined;

afterEach(() => {
  child?.kill('SIGKILL');
  child = undefined;
});

const waitForPort = async (output: () => string, port: number): Promise<void> => {
  const started = performance.now();
  while (!output().includes(`puerto ${port}`)) {
    if (performance.now() - started > 15_000) throw new Error(`la API no arrancó: ${output().slice(-500)}`);
    await new Promise((resolve) => setTimeout(resolve, 100));
  }
};

const stopChild = async (): Promise<void> => {
  if (child === undefined) return;
  const exited = new Promise<void>((resolve) => {
    const timer = setTimeout(() => resolve(), 15_000);
    child?.once('exit', () => {
      clearTimeout(timer);
      resolve();
    });
  });
  child.kill('SIGTERM');
  const finished = await Promise.race([
    exited,
    new Promise<'timeout'>((resolve) => setTimeout(() => resolve('timeout'), 8000)),
  ]);
  if (finished === 'timeout') {
    child.kill('SIGKILL');
    await exited;
  }
  child = undefined;
};

/** R12 + cableado: /api/incidents/* responde tras el arranque con sesión de #9. */
describe('R12: arranque con rutas operativas cableadas', () => {
  test('operaciones exige sesión y el detalle operativo responde con sesión', { timeout: 90_000 }, async () => {
    const dbUrl = scratchDatabaseUrl('incident-ops-boot');
    await createScratchDb(dbUrl);
    try {
      assert.equal(runDbMigrate(dbUrl), 0);
      const hash = await new ScryptPasswordHasher().hash('admin-12345678');
      const setup = new Pool({ connectionString: dbUrl });
      let incidentId: string;
      try {
        await setup.query(`INSERT INTO users (email, password_hash, role) VALUES ('boot@example.com', $1, 'admin')`, [
          hash,
        ]);
        const created = await setup.query(
          `INSERT INTO incidents (status, device_id, shipment_id, alert_id, opened_at) VALUES ('open', 'dev-boot', 'S1', 'A1', now()) RETURNING id`,
        );
        incidentId = (created.rows[0] as Record<string, string>)['id'] as string;
        await setup.query(
          `INSERT INTO alerts (alert_id, is_closed, device_id, occurred_at, alert_type) VALUES ('A1', false, 'dev-boot', now(), 'temperature')`,
        );
      } finally {
        await setup.end();
      }
      child = spawn(process.execPath, [...aliasHookArgs, mainPath], {
        stdio: ['ignore', 'pipe', 'pipe'],
        env: {
          PATH: process.env.PATH ?? '',
          DATABASE_URL: dbUrl,
          PORT: '18087',
          AUTH_SESSION_SECRET: SECRET,
          WORKER_ENABLED: 'false',
          WORKER_POLL_INTERVAL_MS: '60000',
          TIVE_CLIENT_ID: 'boot-client',
          TIVE_CLIENT_SECRET: 'boot-secret',
          TIVE_ACCOUNT_ID: '1',
          TIVE_API_BASE_URL: 'http://127.0.0.1:9',
        },
        timeout: 30_000,
      });
      let output = '';
      child.stdout?.on('data', (chunk: Buffer) => {
        output += chunk.toString();
      });
      child.stderr?.on('data', (chunk: Buffer) => {
        output += chunk.toString();
      });
      await waitForPort(() => output, 18087);
      const anon = await fetch(`http://127.0.0.1:18087/api/incidents/${incidentId}/operations`);
      assert.equal(anon.status, 401);
      const login = await fetch('http://127.0.0.1:18087/api/auth/login', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ email: 'boot@example.com', password: 'admin-12345678' }),
      });
      assert.equal(login.status, 200);
      const cookie = (login.headers.get('set-cookie') ?? '').split(';')[0] as string;
      const operations = await fetch(`http://127.0.0.1:18087/api/incidents/${incidentId}/operations`, {
        headers: { cookie },
      });
      assert.equal(operations.status, 200);
      const body = (await operations.json()) as Record<string, unknown>;
      assert.deepEqual((body['incident'] as Record<string, unknown>)['status'], 'open');
      assert.equal(body['sync'] as Record<string, unknown> | null, null);
      assert.deepEqual(body['events'], []);
      await stopChild();
    } finally {
      await dropScratchDb(dbUrl);
    }
  });
});

test(
  'A4: el arranque en solo lectura concilia REST y muestra tipo, fecha y severidad del catálogo',
  { timeout: 30_000 },
  async () => {
    const recent = new Date(Date.now() - 60_000).toISOString();
    const old = new Date(Date.now() - 120_000).toISOString();
    const calls: string[] = [];
    const fake = createServer((req, res) => {
      const url = new URL(req.url ?? '/', 'http://localhost');
      const method = req.method ?? '';
      calls.push(`${method} ${url.pathname}`);
      const reply = (status: number, body: unknown) => {
        res.writeHead(status, { 'content-type': 'application/json' });
        res.end(JSON.stringify(body));
      };
      if (method === 'POST' && url.pathname === '/authenticate') {
        req.resume();
        reply(200, { access_token: 'example-token', expires_in: 3600 });
        return;
      }
      if (
        method !== 'GET' ||
        req.headers['x-tive-account-id'] !== '7' ||
        req.headers.authorization !== 'Bearer example-token'
      ) {
        reply(405, {});
        return;
      }
      if (url.pathname === '/Shipments') {
        const data =
          url.searchParams.get('States') === 'Active'
            ? [{ shipmentId: 'shipment-example', publicShipmentId: 'public-example', deviceIds: ['device-example'] }]
            : [];
        reply(200, { data });
      } else if (url.pathname === '/Devices/device-example') {
        reply(200, { deviceId: 'device-example', transmissionInterval: 30 });
      } else if (url.pathname === '/Shipments/shipment-example/status') {
        reply(200, { temperatureCelsius: 15 });
      } else if (url.pathname.endsWith('/trackerData')) {
        reply(200, { data: [{ deviceId: 'device-example', measurementTime: recent, battery: 90 }] });
      } else if (url.pathname.endsWith('/alerts')) {
        reply(200, {
          data: [
            {
              alertId: 'alert-example',
              accountId: 7,
              shipmentId: 'shipment-example',
              deviceId: 'device-example',
              isClosed: false,
              trigger: { type: 'Fallback' },
              details: [
                { type: 'ExampleAlert', dateTime: old },
                { type: 'ExampleAlert', dateTime: recent },
              ],
            },
          ],
        });
      } else {
        reply(404, {});
      }
    });
    const dbUrl = scratchDatabaseUrl('omnisource-readonly-boot');
    const opened = fake.listen(0, '127.0.0.1');
    await once(opened, 'listening');
    const address = fake.address();
    assert.ok(address && typeof address !== 'string');
    await createScratchDb(dbUrl);
    const pool = new Pool({ connectionString: dbUrl });
    try {
      assert.equal(runDbMigrate(dbUrl), 0);
      await pool.query(
        "INSERT INTO alert_catalog (alert_type, label, severity, response_target_minutes) VALUES ('ExampleAlert', 'Alerta ficticia', 'critica', 30)",
      );
      const hash = await new ScryptPasswordHasher().hash('admin-12345678');
      await pool.query(
        "INSERT INTO users (email, password_hash, role) VALUES ('demo@example.test', $1, 'monitorista')",
        [hash],
      );
      const port = 18104;
      const root = `http://127.0.0.1:${port}`;
      child = spawn(process.execPath, [...aliasHookArgs, mainPath], {
        stdio: ['ignore', 'pipe', 'pipe'],
        env: {
          PATH: process.env.PATH ?? '',
          DATABASE_URL: dbUrl,
          PORT: String(port),
          WORKER_ENABLED: 'false',
          TIVE_CLIENT_ID: 'example-client',
          TIVE_CLIENT_SECRET: 'example-secret',
          TIVE_ACCOUNT_ID: '7',
          AUTH_SESSION_SECRET: SECRET,
          TIVE_READ_ONLY: 'true',
          TIVE_API_BASE_URL: `http://127.0.0.1:${address.port}`,
        },
      });
      let output = '';
      child.stdout?.on('data', (chunk: Buffer) => {
        output += chunk.toString();
      });
      child.stderr?.on('data', (chunk: Buffer) => {
        output += chunk.toString();
      });
      await waitForPort(() => output, port);
      let items: { id: string; alertType: string; severity: string; openedAt: string }[] = [];
      for (let i = 0; i < 40 && items.length === 0; i++) {
        const response = await fetch(`${root}/api/dashboard/incidents?limit=10`);
        assert.equal(response.status, 200);
        ({ items } = (await response.json()) as { items: typeof items });
        if (items.length === 0) await new Promise((resolve) => setTimeout(resolve, 100));
      }
      assert.equal(items.length, 1);
      assert.equal(items[0]?.alertType, 'ExampleAlert');
      assert.equal(items[0]?.severity, 'critica');
      assert.equal(items[0]?.openedAt, recent);
      const login = await fetch(`${root}/api/auth/login`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ email: 'demo@example.test', password: 'admin-12345678' }),
      });
      assert.equal(login.status, 200);
      const cookie = login.headers.get('set-cookie')?.split(';')[0] ?? '';
      const incidentPath = `${root}/api/incidents/${items[0]?.id}`;
      const ops = await fetch(`${incidentPath}/operations`, { headers: { cookie } });
      assert.equal(ops.status, 200);
      assert.equal(((await ops.json()) as OperationsView).sync?.state, 'read_only');
      const live = await fetch(`${incidentPath}/tive-live`, { headers: { cookie } });
      assert.equal(live.status, 200);
      const liveBody = (await live.json()) as TiveLiveView;
      assert.equal(liveBody.alert?.condition, 'active');
      assert.equal(liveBody.alert?.observedAt, recent);
      assert.ok(calls.includes('GET /Shipments/shipment-example/alerts'));
      assert.ok(calls.includes('GET /Shipments/shipment-example/status'));
      assert.ok(calls.every((call) => call === 'POST /authenticate' || call.startsWith('GET ')));
    } finally {
      await stopChild();
      fake.close();
      await pool.end();
      await dropScratchDb(dbUrl);
    }
  },
);
