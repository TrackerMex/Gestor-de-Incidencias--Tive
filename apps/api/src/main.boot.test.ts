import { describe, test, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { spawn, type ChildProcess } from 'node:child_process';
import { mkdtemp, readdir } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { aliasHookArgs } from './test-support/alias-hook-args.ts';

const mainPath = fileURLToPath(new URL('./main.ts', import.meta.url));
const PORT = 18081;

let child: ChildProcess | undefined;

afterEach(() => {
  child?.kill('SIGKILL');
  child = undefined;
});

describe('R3: la API arranca sin secreto con la ingesta deshabilitada', () => {
  test('arranca, /webhooks/tive responde 503 con cuerpo vacío y no escribe nada', async () => {
    const spoolDir = await mkdtemp(path.join(tmpdir(), 'tive-spool-boot-'));
    child = spawn(process.execPath, [...aliasHookArgs, mainPath], {
      stdio: ['ignore', 'pipe', 'pipe'],
      env: {
        PATH: process.env.PATH ?? '',
        DATABASE_URL: 'postgres://tive:tive@localhost:5432/tive',
        PORT: String(PORT),
        INGESTION_SPOOL_DIR: spoolDir,
      },
      timeout: 15_000,
    });
    let output = '';
    child.stdout?.on('data', (chunk: Buffer) => {
      output += chunk.toString();
    });
    const started = performance.now();
    while (!output.includes(`puerto ${PORT}`)) {
      if (performance.now() - started > 10_000) {
        throw new Error(`la API no arrancó: ${output}`);
      }
      await new Promise((resolve) => setTimeout(resolve, 100));
    }
    assert.match(output, new RegExp(`puerto ${PORT}`));

    const res = await fetch(`http://127.0.0.1:${PORT}/webhooks/tive`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: '{"a":1}',
    });
    assert.equal(res.status, 503);
    assert.equal(await res.text(), '');
    assert.deepEqual(await readdir(spoolDir), []);
  });

  test('con secreto pero sin directorio la API no arranca y nombra INGESTION_SPOOL_DIR', async () => {
    child = spawn(process.execPath, [...aliasHookArgs, mainPath], {
      stdio: ['ignore', 'pipe', 'pipe'],
      env: {
        PATH: process.env.PATH ?? '',
        DATABASE_URL: 'postgres://tive:tive@localhost:5432/tive',
        PORT: String(PORT),
        TIVE_WEBHOOK_SECRET: 's3cret',
      },
      timeout: 15_000,
    });
    let output = '';
    child.stderr?.on('data', (chunk: Buffer) => {
      output += chunk.toString();
    });
    const code: number | null = await new Promise((resolve) => {
      child?.once('exit', resolve);
    });
    assert.notEqual(code, 0);
    assert.equal(output.includes('ERR_MODULE_NOT_FOUND'), false, output);
    assert.match(output, /INGESTION_SPOOL_DIR/);
    assert.equal(output.includes('s3cret'), false);
  });
});
