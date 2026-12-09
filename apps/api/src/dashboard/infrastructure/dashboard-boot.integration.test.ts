import { describe, test, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { spawn, type ChildProcess } from 'node:child_process';
import { Pool } from 'pg';
import { fileURLToPath } from 'node:url';
import { aliasHookArgs } from '@/test-support/alias-hook-args.ts';
import { createScratchDb, dropScratchDb, runDbMigrate, scratchDatabaseUrl } from '@/db/test-helpers.ts';
import { HmacSessionService } from '@/auth/infrastructure/hmac-session-service.ts';

const mainPath = fileURLToPath(new URL('../../main.ts', import.meta.url));
const SECRET = 'dashboard-boot-secret-que-supera-32-chars!!';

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
  child.kill('SIGTERM');
  const exited = await new Promise<boolean>((resolve) => {
    const timer = setTimeout(() => resolve(false), 8000);
    child?.once('exit', () => {
      clearTimeout(timer);
      resolve(true);
    });
  });
  if (!exited) child?.kill('SIGKILL');
  child = undefined;
};

/**
 * Deuda R1 de #9: cobertura E2E de `/api/dashboard/*` — las cuatro rutas
 * responden 200 sin sesión y con cookie ausente, inválida o caducada.
 */
describe('R1 de #9: /api/dashboard/* público de extremo a extremo', () => {
  test('lista, detalle, telemetría y eventos 200 sin sesión o con sesión inválida', { timeout: 90_000 }, async () => {
    const dbUrl = scratchDatabaseUrl('dashboard-boot');
    await createScratchDb(dbUrl);
    try {
      assert.equal(runDbMigrate(dbUrl), 0);
      const setup = new Pool({ connectionString: dbUrl });
      try {
        await setup.query(
          `INSERT INTO incidents (id, status, device_id, shipment_id, alert_id, opened_at) VALUES ('11111111-1111-4111-8111-111111111111', 'open', 'dev-boot', 'ship-boot', 'al-boot', '2026-12-01T12:00:00.000Z')`,
        );
        await setup.query(
          `INSERT INTO alerts (alert_id, is_closed, device_id, occurred_at, alert_type) VALUES ('al-boot', false, 'dev-boot', '2026-12-01T11:00:00.000Z', 'TEMP_HIGH')`,
        );
        await setup.query(
          `INSERT INTO readings (device_id, entry_time, shipment_id, temperature_celsius, latitude, longitude, location_address) VALUES ('dev-boot', '2026-12-01T11:30:00.000Z', 'ship-boot', 21.5, '19.43', '-99.13', 'Calle Boot 1')`,
        );
      } finally {
        await setup.end();
      }
      child = spawn(process.execPath, [...aliasHookArgs, mainPath], {
        stdio: ['ignore', 'pipe', 'pipe'],
        env: {
          PATH: process.env.PATH ?? '',
          DATABASE_URL: dbUrl,
          PORT: '18086',
          AUTH_SESSION_SECRET: SECRET,
          WORKER_POLL_INTERVAL_MS: '60000',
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
      await waitForPort(() => output, 18086);
      const expired = new HmacSessionService({ secret: SECRET, ttlSeconds: -1 }).issue({
        id: 'u-x',
        role: 'monitorista',
      });
      const cookieSets: Array<Record<string, string>> = [
        {},
        { cookie: 'tive_session=aaa.bbb' },
        { cookie: `tive_session=${expired.token}` },
      ];
      for (const headers of cookieSets) {
        const list = await fetch('http://127.0.0.1:18086/api/dashboard/incidents', { headers });
        assert.equal(list.status, 200, JSON.stringify(headers));
        assert.equal(list.headers.get('cache-control'), 'no-store');
        const listBody = (await list.json()) as { items: unknown[]; nextCursor: unknown };
        assert.equal(listBody.items.length, 1);
        const detail = await fetch(
          'http://127.0.0.1:18086/api/dashboard/incidents/11111111-1111-4111-8111-111111111111',
          { headers },
        );
        assert.equal(detail.status, 200, JSON.stringify(headers));
        const telemetry = await fetch(
          'http://127.0.0.1:18086/api/dashboard/incidents/11111111-1111-4111-8111-111111111111/telemetry?from=2026-12-01T00:00:00.000Z&to=2026-12-02T00:00:00.000Z',
          { headers },
        );
        assert.equal(telemetry.status, 200, JSON.stringify(headers));
        // Misma proyección con y sin sesión.
        const anonDetail = await (
          await fetch('http://127.0.0.1:18086/api/dashboard/incidents/11111111-1111-4111-8111-111111111111')
        ).json();
        assert.deepEqual(await detail.json(), anonDetail);
      }
      const events = await fetch('http://127.0.0.1:18086/api/dashboard/events');
      assert.equal(events.status, 200);
      assert.match(events.headers.get('content-type') ?? '', /text\/event-stream/);
      const reader = events.body?.getReader();
      assert.ok(reader !== undefined);
      const decoder = new TextDecoder();
      let text = '';
      const started = performance.now();
      while (!text.includes('event: ready') && performance.now() - started < 10_000) {
        const { done, value } = await reader.read();
        if (done) break;
        text += decoder.decode(value, { stream: true });
      }
      assert.ok(text.includes('event: ready'));
      assert.ok(text.includes('data: {}'));
      await reader.cancel().catch(() => {});
    } finally {
      await stopChild();
      await dropScratchDb(dbUrl);
    }
  });
});
