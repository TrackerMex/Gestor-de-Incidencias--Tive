import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { ConfigError, loadTiveConfig, type TiveClientConfig } from '@/config/config.ts';
import { TiveApiError, TiveAuthError } from '@/tive-api/domain/tive-errors.ts';
import type { FetchFn, TiveClock } from './tive-transport.ts';
import { HttpTiveApiClient } from './http-tive-api-client.ts';

const SECRET = 'client-secret-MARKER-xyz';
const TOKEN = 'access-token-MARKER-xyz';

const CONFIG: TiveClientConfig = {
  clientId: 'cid',
  clientSecret: SECRET,
  accountId: 123,
  baseUrl: 'https://api.tive.com/public/v3',
  timeoutMs: 1000,
  tokenRefreshMarginS: 60,
};

const clock: TiveClock = { now: () => 1_000_000, sleep: () => Promise.resolve() };

type Scripted = Array<{ status: number; body?: unknown } | { error: string }>;

const clientWith = (script: Scripted): HttpTiveApiClient => {
  let ops = 0;
  const fetchFn: FetchFn = (url) => {
    if (url.endsWith('/authenticate')) {
      return Promise.resolve(
        new Response(JSON.stringify({ access_token: TOKEN, token_type: 'Bearer', expires_in: '3600' }), {
          status: 200,
        }),
      );
    }
    const step = script[Math.min(ops, script.length - 1)] as { status?: number; body?: unknown; error?: string };
    ops += 1;
    if (step !== undefined && 'error' in step) return Promise.reject(new Error(step.error));
    return Promise.resolve(new Response(JSON.stringify(step?.body ?? {}), { status: step?.status ?? 500 }));
  };
  return new HttpTiveApiClient({ config: CONFIG, fetchFn, clock });
};

async function assertNoLeak(
  promise: Promise<unknown>,
  expected: new (...args: never[]) => Error,
  where: string,
): Promise<void> {
  try {
    await promise;
    assert.fail(`${where}: debió lanzar`);
  } catch (error) {
    assert.ok(error instanceof expected, `${where}: tipo inesperado`);
    assert.ok(error instanceof Error);
    for (const secret of [SECRET, TOKEN, 'Authorization', `Bearer ${TOKEN}`]) {
      assert.equal(error.message.includes(secret), false, `${where}: fuga en message`);
      assert.equal((error.stack ?? '').includes(secret), false, `${where}: fuga en stack`);
    }
  }
}

describe('R11: ningún error contiene secretos, tokens ni Authorization', () => {
  test('401 en authenticate, 400/500 en operaciones y timeout no filtran', async () => {
    const authFail: FetchFn = (url) =>
      Promise.resolve(new Response('{}', { status: url.endsWith('/authenticate') ? 401 : 200 }));
    await assertNoLeak(
      new HttpTiveApiClient({ config: CONFIG, fetchFn: authFail, clock }).listAccounts(),
      TiveAuthError,
      'auth-401',
    );
    await assertNoLeak(clientWith([{ status: 400, body: { Type: 'x' } }]).listAccounts(), TiveApiError, 'op-400');
    await assertNoLeak(
      clientWith([
        { status: 500, body: {} },
        { status: 500, body: {} },
        { status: 500, body: {} },
        { status: 500, body: {} },
      ]).listAccounts(),
      TiveApiError,
      'op-500',
    );
    await assertNoLeak(
      clientWith([{ error: 'socket hang up' }, { error: 'x' }, { error: 'x' }, { error: 'x' }]).listAccounts(),
      TiveApiError,
      'network',
    );
  });

  test('ConfigError de Tive no incluye valores', async () => {
    try {
      loadTiveConfig({ TIVE_CLIENT_ID: 'cid-fuga', TIVE_CLIENT_SECRET: 'sec-fuga', TIVE_ACCOUNT_ID: 'no-num' });
      assert.fail('debió lanzar');
    } catch (error) {
      assert.ok(error instanceof ConfigError);
      assert.equal(error.message.includes('cid-fuga'), false);
      assert.equal(error.message.includes('sec-fuga'), false);
      assert.match(error.message, /TIVE_ACCOUNT_ID/);
    }
  });
});
