import { describe, test, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { spawn, type ChildProcess } from 'node:child_process';
import { Pool } from 'pg';
import { fileURLToPath } from 'node:url';
import { aliasHookArgs } from './test-support/alias-hook-args.ts';
import {
  createScratchDb,
  dropScratchDb,
  runDbMigrate,
  scratchDatabaseUrl,
} from './db/test-helpers.ts';

const mainPath = fileURLToPath(new URL('./main.ts', import.meta.url));

let child: ChildProcess | undefined;

afterEach(() => {
  child?.kill('SIGKILL');
  child = undefined;
});

const waitForPort = async (output: () => string, port: number): Promise<void> => {
  const started = performance.now();
  while (!output().includes(`puerto ${port}`)) {
    if (performance.now() - started > 10_000) throw new Error(`la API no arrancó: ${output()}`);
    await new Promise((resolve) => setTimeout(resolve, 100));
  }
};

const waitFor = async (cond: () => Promise<boolean>, label: string): Promise<void> => {
  const started = performance.now();
  while (!(await cond())) {
    if (performance.now() - started > 10_000) throw new Error(`timeout esperando: ${label}`);
    await new Promise((resolve) => setTimeout(resolve, 100));
  }
};

const stopChild = async (): Promise<void> => {
  if (child === undefined) return;
  child.kill('SIGTERM');
  const exited = await new Promise<boolean>((resolve) => {
    const timer = setTimeout(() => resolve(false), 5000);
    child?.once('exit', () => {
      clearTimeout(timer);
      resolve(true);
    });
  });
  if (!exited) child?.kill('SIGKILL');
  child = undefined;
};

describe('R11: el worker arranca con la API y procesa la cola', () => {
  test('habilitado procesa pendientes al arrancar contra su base', async () => {
    const dbUrl = scratchDatabaseUrl('worker-boot');
    await createScratchDb(dbUrl);
    try {
      assert.equal(runDbMigrate(dbUrl), 0);
      const setup = new Pool({ connectionString: dbUrl });
      try {
        await setup.query(
          `INSERT INTO tive_events_raw (receipt_id, payload) VALUES ('11111111-2222-3333-4444-555555555555', '{"DeviceId":"DB-1","EntryTimeEpoch":1700000000000}')`,
        );
      } finally {
        await setup.end();
      }
      child = spawn(process.execPath, [...aliasHookArgs, mainPath], {
        stdio: ['ignore', 'pipe', 'pipe'],
        env: {
          PATH: process.env.PATH ?? '',
          DATABASE_URL: dbUrl,
          PORT: '18082',
          WORKER_ENABLED: 'true',
          WORKER_POLL_INTERVAL_MS: '200',
          WORKER_BATCH_SIZE: '10',
        },
        timeout: 15_000,
      });
      let output = '';
      child.stdout?.on('data', (chunk: Buffer) => {
        output += chunk.toString();
      });
      await waitForPort(() => output, 18082);

      const check = new Pool({ connectionString: dbUrl });
      try {
        await waitFor(async () => {
          const { rows } = await check.query<{ n: string }>(
            `SELECT COUNT(*) AS n FROM tive_events_raw WHERE status = 'done'`,
          );
          return Number(rows[0]?.n ?? 0) === 1;
        }, 'fila marcada done');
        const { rows } = await check.query<{ device_id: string }>(`SELECT device_id FROM readings`);
        assert.equal(rows.length, 1);
        assert.equal(rows[0]?.device_id, 'DB-1');
      } finally {
        await check.end();
      }
      await stopChild();
    } finally {
      await dropScratchDb(dbUrl);
    }
  });

  test('deshabilitado no arranca el bucle y deja pendientes intactos', async () => {
    const dbUrl = scratchDatabaseUrl('worker-boot-off');
    await createScratchDb(dbUrl);
    try {
      assert.equal(runDbMigrate(dbUrl), 0);
      const setup = new Pool({ connectionString: dbUrl });
      try {
        await setup.query(
          `INSERT INTO tive_events_raw (receipt_id, payload) VALUES ('22222222-2222-3333-4444-555555555555', '{"DeviceId":"DB-2","EntryTimeEpoch":1700000000000}')`,
        );
      } finally {
        await setup.end();
      }
      child = spawn(process.execPath, [...aliasHookArgs, mainPath], {
        stdio: ['ignore', 'pipe', 'pipe'],
        env: {
          PATH: process.env.PATH ?? '',
          DATABASE_URL: dbUrl,
          PORT: '18083',
          WORKER_ENABLED: 'false',
        },
        timeout: 15_000,
      });
      let output = '';
      child.stdout?.on('data', (chunk: Buffer) => {
        output += chunk.toString();
      });
      await waitForPort(() => output, 18083);
      await new Promise((resolve) => setTimeout(resolve, 1500));
      const check = new Pool({ connectionString: dbUrl });
      try {
        const { rows } = await check.query<{ status: string }>(
          `SELECT status FROM tive_events_raw`,
        );
        assert.equal(rows.length, 1);
        assert.equal(rows[0]?.status, 'pending');
      } finally {
        await check.end();
      }
      await stopChild();
    } finally {
      await dropScratchDb(dbUrl);
    }
  });
});
