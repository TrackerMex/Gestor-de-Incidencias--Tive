import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { TiveApiError, TiveAuthError, TiveRateLimitError } from '@/tive-api/domain/tive-errors.ts';
import type { FetchFn, TiveClock } from './tive-transport.ts';
import { TiveRateLimiter } from './tive-rate-limiter.ts';
import { performTiveRequest, type TokenSource } from './tive-request.ts';

type ScriptedStep =
  | { readonly status: number; readonly body?: unknown; readonly headers?: Record<string, string> }
  | { readonly error: string };

interface Call {
  readonly url: string;
  readonly method: string;
  readonly headers: Record<string, string>;
  readonly body: unknown;
}

const ok = (body: unknown = {}): ScriptedStep => ({ status: 200, body });

const makeFetch = (script: ScriptedStep[]): { fetchFn: FetchFn; calls: Call[] } => {
  const calls: Call[] = [];
  const fetchFn: FetchFn = (url, init) => {
    calls.push({ url, method: init.method, headers: { ...init.headers }, body: init.body });
    const step = script[Math.min(calls.length - 1, script.length - 1)] as ScriptedStep;
    if ('error' in step) return Promise.reject(new Error(step.error));
    const headers = new Headers({ 'content-type': 'application/json' });
    for (const [k, v] of Object.entries(step.headers ?? {})) headers.set(k, v);
    return Promise.resolve(new Response(JSON.stringify(step.body ?? {}), { status: step.status, headers }));
  };
  return { fetchFn, calls };
};

const makeClock = (start = 1_000_000): TiveClock & { sleeps: number[] } => {
  const sleeps: number[] = [];
  return {
    now: () => start,
    sleep: (ms: number) => {
      sleeps.push(ms);
      return Promise.resolve();
    },
    sleeps,
  };
};

interface FakeProvider extends TokenSource {
  readonly authCalls: () => number;
  readonly invalidations: () => number;
}

const makeProvider = (tokens: string[] = ['tok-1', 'tok-2', 'tok-3', 'tok-4', 'tok-5']): FakeProvider => {
  let calls = 0;
  let invalidated = 0;
  let current = tokens[0] as string;
  return {
    authCalls: () => calls,
    invalidations: () => invalidated,
    getToken: () => {
      calls += 1;
      return Promise.resolve(current);
    },
    invalidate: () => {
      invalidated += 1;
      const next = tokens[calls] as string | undefined;
      if (next !== undefined) current = next;
    },
  };
};

const depsOf = (
  fetch: ReturnType<typeof makeFetch>,
  clock: TiveClock & { sleeps: number[] },
  provider: FakeProvider,
  accountId: number | null = 123,
): Parameters<typeof performTiveRequest>[0] => ({
  provider,
  limiter: new TiveRateLimiter(clock),
  fetchFn: fetch.fetchFn,
  clock,
  accountId,
  timeoutMs: 10_000,
  retryAfterCapMs: 60_000,
});

const input = {
  method: 'GET' as const,
  routeTemplate: '/Shipments/{id}/trackerData',
  url: 'https://api.tive.com/public/v3/Shipments/S1/trackerData',
};

describe('R4: 401 invalida, renueva y reintenta una sola vez', () => {
  test('401 → token nuevo → 200 con el Bearer renovado', async () => {
    const fetch = makeFetch([{ status: 401, body: {} }, ok({ data: [] })]);
    const clock = makeClock();
    const provider = makeProvider();
    const res = await performTiveRequest(depsOf(fetch, clock, provider), input);
    assert.equal(res.status, 200);
    assert.equal(fetch.calls.length, 2);
    assert.equal(fetch.calls[0]?.headers['authorization'], 'Bearer tok-1');
    assert.equal(fetch.calls[1]?.headers['authorization'], 'Bearer tok-2');
    assert.equal(provider.invalidations(), 1);
  });

  test('doble 401 lanza TiveAuthError sin tercer intento', async () => {
    const fetch = makeFetch([
      { status: 401, body: {} },
      { status: 401, body: {} },
    ]);
    const clock = makeClock();
    const provider = makeProvider();
    await assert.rejects(performTiveRequest(depsOf(fetch, clock, provider), input), TiveAuthError);
    assert.equal(fetch.calls.length, 2);
  });

  test('401 en la primera autenticación lanza TiveAuthError sin pedir la operación', async () => {
    const fetch = makeFetch([{ status: 401, body: {} }]);
    const clock = makeClock();
    const authProvider: FakeProvider = {
      ...makeProvider(),
      getToken: () => Promise.reject(new TiveAuthError('tive authenticate failed: unauthorized')),
    };
    await assert.rejects(performTiveRequest(depsOf(fetch, clock, authProvider), input), TiveAuthError);
    assert.equal(fetch.calls.length, 0);
  });
});

describe('R8: 4xx no reintenta; 5xx/red/timeout reintenta 3 veces con backoff', () => {
  test('400, 403 y 404: un solo intento y TiveApiError con su código', async () => {
    for (const status of [400, 403, 404]) {
      const fetch = makeFetch([{ status, body: {} }]);
      const clock = makeClock();
      await assert.rejects(performTiveRequest(depsOf(fetch, clock, makeProvider()), input), (error: unknown) => {
        assert.ok(error instanceof TiveApiError);
        assert.equal(error.status, status);
        return true;
      });
      assert.equal(fetch.calls.length, 1, `status ${status} debe intentarse una vez`);
      assert.deepEqual(clock.sleeps, []);
    }
  });

  test('500, 503 y error de red: 4 intentos con esperas 500/1000/2000', async () => {
    for (const step of [
      { status: 500, body: {} },
      { status: 503, body: {} },
      { error: 'socket hang up' },
    ] as ScriptedStep[]) {
      const fetch = makeFetch([step, step, step, step]);
      const clock = makeClock();
      await assert.rejects(performTiveRequest(depsOf(fetch, clock, makeProvider()), input), TiveApiError);
      assert.equal(fetch.calls.length, 4);
      assert.deepEqual(clock.sleeps, [500, 1000, 2000]);
    }
  });

  test('timeout rechazado cuenta como reintentable', async () => {
    const fetch = makeFetch([{ error: 'The operation was aborted' }, ok({})]);
    const clock = makeClock();
    const res = await performTiveRequest(depsOf(fetch, clock, makeProvider()), input);
    assert.equal(res.status, 200);
    assert.deepEqual(clock.sleeps, [500]);
  });

  test('éxito tras dos 500 no espera de más y devuelve la respuesta', async () => {
    const fetch = makeFetch([{ status: 500, body: {} }, { status: 500, body: {} }, ok({ done: true })]);
    const clock = makeClock();
    const res = await performTiveRequest(depsOf(fetch, clock, makeProvider()), input);
    assert.equal(res.status, 200);
    assert.deepEqual(await res.json(), { done: true });
    assert.deepEqual(clock.sleeps, [500, 1000]);
  });
});

describe('R7: 429 espera Retry-After y reintenta hasta 3 veces', () => {
  test('Retry-After numérico espera esos segundos y reintenta', async () => {
    const fetch = makeFetch([{ status: 429, body: {}, headers: { 'retry-after': '2' } }, ok({})]);
    const clock = makeClock();
    const res = await performTiveRequest(depsOf(fetch, clock, makeProvider()), input);
    assert.equal(res.status, 200);
    assert.deepEqual(clock.sleeps, [2000]);
  });

  test('Retry-After con HTTP-date espera hasta ese instante', async () => {
    const date = new Date(1_000_000 + 5000).toUTCString();
    const fetch = makeFetch([{ status: 429, body: {}, headers: { 'retry-after': date } }, ok({})]);
    const clock = makeClock();
    const res = await performTiveRequest(depsOf(fetch, clock, makeProvider()), input);
    assert.equal(res.status, 200);
    assert.deepEqual(clock.sleeps, [5000]);
  });

  test('sin Retry-After usa el backoff por defecto', async () => {
    const fetch = makeFetch([{ status: 429, body: {} }, ok({})]);
    const clock = makeClock();
    const res = await performTiveRequest(depsOf(fetch, clock, makeProvider()), input);
    assert.equal(res.status, 200);
    assert.deepEqual(clock.sleeps, [500]);
  });

  test('Retry-After gigante se acota al tope', async () => {
    const fetch = makeFetch([{ status: 429, body: {}, headers: { 'retry-after': '3600' } }, ok({})]);
    const clock = makeClock();
    const res = await performTiveRequest(depsOf(fetch, clock, makeProvider()), input);
    assert.equal(res.status, 200);
    assert.equal(fetch.calls.length, 2);
    assert.deepEqual(clock.sleeps, [60_000]);
  });

  test('429 persistente: 4 intentos y TiveRateLimitError', async () => {
    const fetch = makeFetch([
      { status: 429, body: {}, headers: { 'retry-after': '1' } },
      { status: 429, body: {}, headers: { 'retry-after': '1' } },
      { status: 429, body: {}, headers: { 'retry-after': '1' } },
      { status: 429, body: {}, headers: { 'retry-after': '1' } },
    ]);
    const clock = makeClock();
    await assert.rejects(performTiveRequest(depsOf(fetch, clock, makeProvider()), input), (error: unknown) => {
      assert.ok(error instanceof TiveRateLimitError);
      assert.equal((error as TiveRateLimitError).status, 429);
      return true;
    });
    assert.equal(fetch.calls.length, 4);
    assert.deepEqual(clock.sleeps, [1000, 1000, 1000]);
  });
});

describe('R5 (ejecutor): cabeceras Authorization y x-tive-account-id', () => {
  test('envía Bearer y cuenta; sin cuenta omite x-tive-account-id', async () => {
    const fetch = makeFetch([ok({})]);
    const clock = makeClock();
    await performTiveRequest(depsOf(fetch, clock, makeProvider(), 123), input);
    assert.equal(fetch.calls[0]?.headers['authorization'], 'Bearer tok-1');
    assert.equal(fetch.calls[0]?.headers['x-tive-account-id'], '123');

    const fetch2 = makeFetch([ok({})]);
    await performTiveRequest(depsOf(fetch2, clock, makeProvider(), null), input);
    assert.equal(fetch2.calls[0]?.headers['authorization'], 'Bearer tok-1');
    assert.equal('x-tive-account-id' in (fetch2.calls[0]?.headers ?? {}), false);
  });
});
