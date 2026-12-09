import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import type { FetchFn } from '@/tive-api/infrastructure/tive-transport.ts';
import { parseBackfillArgs, runBackfillReadingLocations } from './backfill-reading-locations.ts';

const SECRET = 'secreto-ficticio-que-no-debe-salir';

/** Entorno completo salvo lo que cada caso quite; la base no es alcanzable a propósito. */
const ENV: Readonly<Record<string, string>> = {
  DATABASE_URL: 'postgres://nadie@127.0.0.1:9/no-existe',
  TIVE_READ_ONLY: 'true',
  TIVE_CLIENT_ID: 'cid',
  TIVE_CLIENT_SECRET: SECRET,
  TIVE_ACCOUNT_ID: '7',
  TIVE_API_BASE_URL: 'https://tive.fixture.test/public/v3',
};

const run = async (argv: string[], env: Record<string, string | undefined>) => {
  const calls: string[] = [];
  const fetchFn: FetchFn = (url) => {
    calls.push(url);
    return Promise.resolve(Response.json({}));
  };
  const out: string[] = [];
  const err: string[] = [];
  const code = await runBackfillReadingLocations({
    argv,
    env,
    out: (line) => out.push(line),
    err: (line) => err.push(line),
    fetchFn,
  });
  return { code, calls, out, err };
};

describe('R12 (#24): guardas del comando antes de cualquier petición', () => {
  test('sin TIVE_READ_ONLY=true termina con código 1 y 0 peticiones', async () => {
    for (const readOnly of [undefined, 'false']) {
      const result = await run(['--max-requests=10'], { ...ENV, TIVE_READ_ONLY: readOnly });
      assert.equal(result.code, 1);
      assert.deepEqual(result.calls, []);
      assert.deepEqual(result.out, []);
      assert.match(result.err.join('\n'), /TIVE_READ_ONLY=true/);
    }
  });

  test('sin --max-requests o con un valor fuera de 1..500 termina con código 1 y 0 peticiones', async () => {
    for (const argv of [
      [],
      ['--max-requests=0'],
      ['--max-requests=501'],
      ['--max-requests=abc'],
      ['--max-requests=1.5'],
    ]) {
      const result = await run(argv, ENV);
      assert.equal(result.code, 1, argv.join(' '));
      assert.deepEqual(result.calls, []);
      assert.match(result.err.join('\n'), /--max-requests/);
    }
  });

  test('sin DATABASE_URL o con un argumento desconocido termina con código 1 sin peticiones', async () => {
    const noDb = await run(['--max-requests=10'], { ...ENV, DATABASE_URL: undefined });
    assert.equal(noDb.code, 1);
    assert.match(noDb.err.join('\n'), /DATABASE_URL/);
    const unknown = await run(['--max-requests=10', '--todo'], ENV);
    assert.equal(unknown.code, 1);
    assert.deepEqual([...noDb.calls, ...unknown.calls], []);
  });

  test('la configuración inválida de Tive no imprime secretos', async () => {
    const result = await run(['--max-requests=10'], { ...ENV, TIVE_ACCOUNT_ID: 'x' });
    assert.equal(result.code, 1);
    assert.deepEqual(result.calls, []);
    assert.doesNotMatch(result.err.join('\n'), new RegExp(SECRET));
  });

  test('analiza --dry-run, --max-requests e ignora el separador --', () => {
    assert.deepEqual(parseBackfillArgs(['--', '--dry-run']), { dryRun: true, maxRequests: null });
    assert.deepEqual(parseBackfillArgs(['--max-requests=500']), { dryRun: false, maxRequests: 500 });
    assert.deepEqual(parseBackfillArgs(['--max-requests=1', '--dry-run']), { dryRun: true, maxRequests: 1 });
    assert.ok('error' in parseBackfillArgs(['--max-requests']));
    assert.ok('error' in parseBackfillArgs(['--max-requests=07a']));
  });
});
