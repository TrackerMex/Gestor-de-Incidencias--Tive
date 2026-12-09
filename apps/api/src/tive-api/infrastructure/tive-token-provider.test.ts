import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import type { FetchFn, TiveClock } from './tive-transport.ts';
import { TiveTokenProvider } from './tive-token-provider.ts';
import { TiveApiError, TiveAuthError } from '@/tive-api/domain/tive-errors.ts';

const SECRET = 'test-client-secret';

interface ScriptedResponse {
  readonly status: number;
  readonly body: unknown;
}

function makeTransport(script: ScriptedResponse[] = [{ status: 200, body: { access_token: 'tok-1', token_type: 'Bearer', expires_in: '3600' } }]): {
  fetchFn: FetchFn;
  calls: Array<{ url: string; form: Record<string, string> }>;
} {
  const calls: Array<{ url: string; form: Record<string, string> }> = [];
  const fetchFn: FetchFn = (url, init) => {
    const body = init.body;
    const form: Record<string, string> = {};
    if (body instanceof FormData) {
      for (const [key, value] of body.entries()) form[key] = String(value);
    }
    calls.push({ url, form });
    const next = script[Math.min(calls.length - 1, script.length - 1)] as ScriptedResponse;
    return Promise.resolve(
      new Response(JSON.stringify(next.body), { status: next.status }),
    );
  };
  return { fetchFn, calls };
}

const makeClock = (start = 1_000_000): TiveClock & { advance(ms: number): void } => {
  let now = start;
  return {
    now: () => now,
    sleep: () => Promise.resolve(),
    advance: (ms: number) => {
      now += ms;
    },
  };
};

const providerWith = (
  transport: ReturnType<typeof makeTransport>,
  clock: TiveClock,
  refreshMarginS = 60,
): TiveTokenProvider =>
  new TiveTokenProvider({
    baseUrl: 'https://api.tive.com/public/v3',
    clientId: 'cid',
    clientSecret: SECRET,
    refreshMarginS,
    fetchFn: transport.fetchFn,
    clock,
  });

describe('R2: POST /authenticate con client_credentials y parseo de expires_in', () => {
  test('envía multipart con client_id, client_secret y grant_type, sin revoke_existing_tokens', async () => {
    const transport = makeTransport();
    const provider = providerWith(transport, makeClock());
    assert.equal(await provider.getToken(), 'tok-1');
    assert.equal(transport.calls.length, 1);
    const call = transport.calls[0];
    assert.ok(call !== undefined);
    assert.equal(call.url, 'https://api.tive.com/public/v3/authenticate');
    assert.equal(call.form['client_id'], 'cid');
    assert.equal(call.form['client_secret'], SECRET);
    assert.equal(call.form['grant_type'], 'client_credentials');
    assert.equal('revoke_existing_tokens' in call.form, false);
  });

  test('acepta expires_in numérico y calcula la expiración', async () => {
    const transport = makeTransport([
      { status: 200, body: { access_token: 'tok-n', token_type: 'Bearer', expires_in: 100 } },
    ]);
    const clock = makeClock();
    const provider = providerWith(transport, clock, 60);
    assert.equal(await provider.getToken(), 'tok-n');
    clock.advance(30_000);
    assert.equal(await provider.getToken(), 'tok-n');
    assert.equal(transport.calls.length, 1);
  });

  test('401 en /authenticate lanza TiveAuthError sin reintentar', async () => {
    const transport = makeTransport([{ status: 401, body: {} }]);
    const provider = providerWith(transport, makeClock());
    await assert.rejects(provider.getToken(), TiveAuthError);
    assert.equal(transport.calls.length, 1);
  });

  test('500 o cuerpo malformado lanza TiveApiError sin secretos', async () => {
    for (const script of [
      [{ status: 500, body: {} }],
      [{ status: 200, body: { token_type: 'Bearer' } }],
      [{ status: 200, body: { access_token: '', token_type: 'Bearer', expires_in: '3600' } }],
      [{ status: 200, body: { access_token: 'x', token_type: 'Bearer', expires_in: 'pronto' } }],
    ] as ScriptedResponse[][]) {
      const transport = makeTransport(script);
      const provider = providerWith(transport, makeClock());
      await assert.rejects(provider.getToken(), (error: unknown) => {
        assert.ok(error instanceof TiveApiError);
        assert.equal(error.message.includes(SECRET), false);
        return true;
      });
    }
  });
});

describe('R3: un solo token compartido, single-flight y renovación preventiva', () => {
  test('llamadas sucesivas reutilizan el mismo token', async () => {
    const transport = makeTransport();
    const provider = providerWith(transport, makeClock());
    assert.equal(await provider.getToken(), 'tok-1');
    assert.equal(await provider.getToken(), 'tok-1');
    assert.equal(transport.calls.length, 1);
  });

  test('llamadas concurrentes comparten una sola petición', async () => {
    const transport = makeTransport();
    const provider = providerWith(transport, makeClock());
    const tokens = await Promise.all(
      Array.from({ length: 5 }, () => provider.getToken()),
    );
    assert.deepEqual(tokens, ['tok-1', 'tok-1', 'tok-1', 'tok-1', 'tok-1']);
    assert.equal(transport.calls.length, 1);
  });

  test('renueva al alcanzar el margen preventivo, no antes', async () => {
    const transport = makeTransport([
      { status: 200, body: { access_token: 'tok-1', token_type: 'Bearer', expires_in: 100 } },
      { status: 200, body: { access_token: 'tok-2', token_type: 'Bearer', expires_in: 100 } },
    ]);
    const clock = makeClock();
    const provider = providerWith(transport, clock, 60);
    assert.equal(await provider.getToken(), 'tok-1');
    clock.advance(30_000);
    assert.equal(await provider.getToken(), 'tok-1');
    assert.equal(transport.calls.length, 1);
    clock.advance(20_000);
    assert.equal(await provider.getToken(), 'tok-2');
    assert.equal(transport.calls.length, 2);
  });

  test('invalidar fuerza una nueva petición compartida', async () => {
    const transport = makeTransport([
      { status: 200, body: { access_token: 'tok-1', token_type: 'Bearer', expires_in: '3600' } },
      { status: 200, body: { access_token: 'tok-2', token_type: 'Bearer', expires_in: '3600' } },
    ]);
    const provider = providerWith(transport, makeClock());
    assert.equal(await provider.getToken(), 'tok-1');
    provider.invalidate();
    const tokens = await Promise.all([provider.getToken(), provider.getToken()]);
    assert.deepEqual(tokens, ['tok-2', 'tok-2']);
    assert.equal(transport.calls.length, 2);
  });
});
