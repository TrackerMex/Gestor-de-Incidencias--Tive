import { describe, test, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { spawn, type ChildProcess } from 'node:child_process';
import { Pool } from 'pg';
import { fileURLToPath } from 'node:url';
import {
  createScratchDb,
  dropScratchDb,
  runDbMigrate,
  scratchDatabaseUrl,
} from './db/test-helpers.ts';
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
        await setup.query(`INSERT INTO users (email, password_hash, role) VALUES ('boot@example.com', $1, 'admin')`, [hash]);
        const created = await setup.query(
          `INSERT INTO incidents (status, device_id, shipment_id, alert_id, opened_at) VALUES ('open', 'dev-boot', 'S1', 'A1', now()) RETURNING id`,
        );
        incidentId = (created.rows[0] as Record<string, string>)['id'] as string;
        await setup.query(`INSERT INTO alerts (alert_id, is_closed, device_id, occurred_at, alert_type) VALUES ('A1', false, 'dev-boot', now(), 'temperature')`);
      } finally {
        await setup.end();
      }
      child = spawn(process.execPath, [mainPath], {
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
      const operations = await fetch(`http://127.0.0.1:18087/api/incidents/${incidentId}/operations`, { headers: { cookie } });
      assert.equal(operations.status, 200);
      const body = (await operations.json()) as Record<string, unknown>;
      assert.deepEqual((body['incident'] as Record<string, unknown>)['status'], 'open');
      assert.equal((body['sync'] as Record<string, unknown> | null), null);
      assert.deepEqual(body['events'], []);
      await stopChild();
    } finally {
      await dropScratchDb(dbUrl);
    }
  });
});
