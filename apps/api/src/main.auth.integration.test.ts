import { describe, test, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { spawn, type ChildProcess } from 'node:child_process';
import { Pool } from 'pg';
import { fileURLToPath } from 'node:url';
import { aliasHookArgs } from './test-support/alias-hook-args.ts';
import { createScratchDb, dropScratchDb, runDbMigrate, scratchDatabaseUrl } from './db/test-helpers.ts';
import { ScryptPasswordHasher } from './auth/infrastructure/scrypt-password-hasher.ts';

const mainPath = fileURLToPath(new URL('./main.ts', import.meta.url));
const SECRET = 'boot-test-secret-que-supera-32-chars!!';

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

describe('R8: sin AUTH_SESSION_SECRET la API arranca y /api/auth responde 503', () => {
  test('arranca sin secreto: /health 200 y /api/auth/* 503 sin tocar la base', async () => {
    const dbUrl = scratchDatabaseUrl('auth-boot-off');
    await createScratchDb(dbUrl);
    try {
      assert.equal(runDbMigrate(dbUrl), 0);
      child = spawn(process.execPath, [...aliasHookArgs, mainPath], {
        stdio: ['ignore', 'pipe', 'pipe'],
        env: {
          PATH: process.env.PATH ?? '',
          DATABASE_URL: dbUrl,
          PORT: '18084',
        },
        timeout: 15_000,
      });
      let output = '';
      child.stdout?.on('data', (chunk: Buffer) => {
        output += chunk.toString();
      });
      await waitForPort(() => output, 18084);
      const health = await fetch('http://127.0.0.1:18084/health');
      assert.equal(health.status, 200);
      for (const path of ['/api/auth/login', '/api/auth/me', '/api/auth/users']) {
        const res = await fetch(`http://127.0.0.1:18084${path}`, {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: '{}',
        });
        assert.equal(res.status, 503, path);
        assert.deepEqual(await res.json(), { error: 'auth_unavailable' });
      }
      await stopChild();
    } finally {
      await dropScratchDb(dbUrl);
    }
  });
});

describe('R2: la API arranca con secreto y el login funciona de extremo a extremo', () => {
  test('login + me contra Postgres real con el cableado de main.ts', { timeout: 60_000 }, async () => {
    const dbUrl = scratchDatabaseUrl('auth-boot-on');
    await createScratchDb(dbUrl);
    try {
      assert.equal(runDbMigrate(dbUrl), 0);
      const hash = await new ScryptPasswordHasher().hash('boot-secreta-123456');
      const setup = new Pool({ connectionString: dbUrl });
      try {
        await setup.query(`INSERT INTO users (email, password_hash, role) VALUES ('boot@example.com', $1, 'admin')`, [
          hash,
        ]);
      } finally {
        await setup.end();
      }
      child = spawn(process.execPath, [...aliasHookArgs, mainPath], {
        stdio: ['ignore', 'pipe', 'pipe'],
        env: {
          PATH: process.env.PATH ?? '',
          DATABASE_URL: dbUrl,
          PORT: '18085',
          AUTH_SESSION_SECRET: SECRET,
          WORKER_POLL_INTERVAL_MS: '60000',
        },
        timeout: 20_000,
      });
      let output = '';
      child.stdout?.on('data', (chunk: Buffer) => {
        output += chunk.toString();
      });
      await waitForPort(() => output, 18085);
      const login = await fetch('http://127.0.0.1:18085/api/auth/login', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ email: 'boot@example.com', password: 'boot-secreta-123456' }),
      });
      assert.equal(login.status, 200);
      const setCookie = login.headers.get('set-cookie') ?? '';
      assert.match(setCookie, /^tive_session=[^;]+/);
      const cookie = setCookie.split(';')[0] as string;
      const me = await fetch('http://127.0.0.1:18085/api/auth/me', { headers: { cookie } });
      assert.equal(me.status, 200);
      const meBody = (await me.json()) as Record<string, unknown>;
      assert.equal(typeof meBody['id'], 'string');
      assert.deepEqual({ email: meBody['email'], role: meBody['role'] }, { email: 'boot@example.com', role: 'admin' });
      await stopChild();
    } finally {
      await dropScratchDb(dbUrl);
    }
  });
});
