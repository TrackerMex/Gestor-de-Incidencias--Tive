import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import type { FetchFn } from '@/tive-api/infrastructure/tive-transport.ts';
import { HttpTiveApiClient } from '@/tive-api/infrastructure/http-tive-api-client.ts';
import { GuardedTiveFetch } from './guarded-tive-fetch.ts';

const BASE = 'https://tive.fixture.test/public/v3';

interface Dispatched {
  readonly url: string;
  readonly method: string;
  readonly redirect: RequestInit['redirect'] | undefined;
}

const recorder = (respond: (url: string) => Response = () => Response.json({ data: [] })) => {
  const dispatched: Dispatched[] = [];
  const fetchFn: FetchFn = (url, init) => {
    dispatched.push({ url, method: init.method, redirect: init.redirect });
    return Promise.resolve(
      url.endsWith('/authenticate') ? Response.json({ access_token: 'tok', expires_in: 3600 }) : respond(url),
    );
  };
  return { dispatched, fetchFn };
};

describe('R12 (#24): transporte del relleno con rutas permitidas, sin redirecciones y con tope', () => {
  test('admite solo POST /authenticate y GET /Shipments/{id}/trackerData del origen configurado', async () => {
    const { dispatched, fetchFn } = recorder();
    const guard = new GuardedTiveFetch({ baseUrl: BASE, maxRequests: 10, fetchFn });
    await guard.fetch(`${BASE}/authenticate`, { method: 'POST', headers: {} });
    await guard.fetch(`${BASE}/Shipments/S%2F1/trackerData?Start=x&PageSize=50`, { method: 'GET', headers: {} });
    assert.deepEqual(dispatched, [
      { url: `${BASE}/authenticate`, method: 'POST', redirect: 'error' },
      { url: `${BASE}/Shipments/S%2F1/trackerData?Start=x&PageSize=50`, method: 'GET', redirect: 'error' },
    ]);
    assert.equal(guard.used(), 2);
    assert.equal(guard.remaining(), 8);
    assert.deepEqual(guard.httpStatuses(), {
      'POST /authenticate 200': 1,
      'GET /Shipments/{shipmentId}/trackerData 200': 1,
    });
  });

  test('una ruta no permitida se rechaza sin llegar al fetch y bloquea el resto de la ejecución', async () => {
    for (const [url, method] of [
      [`${BASE}/Shipments/S1/alerts`, 'GET'],
      [`${BASE}/Shipments/S1/status`, 'GET'],
      [`${BASE}/Devices/D1`, 'GET'],
      [`${BASE}/Shipments/S1/trackerData`, 'PUT'],
      [`${BASE}/Shipments/S1/trackerData`, 'POST'],
      [`${BASE}/Shipments/S1/alerts/A1/status`, 'PUT'],
      [`${BASE}/authenticate`, 'GET'],
      ['https://otro.example.test/public/v3/Shipments/S1/trackerData', 'GET'],
      [`${BASE}/Shipments/S1/x/trackerData`, 'GET'],
    ] as const) {
      const { dispatched, fetchFn } = recorder();
      const guard = new GuardedTiveFetch({ baseUrl: BASE, maxRequests: 10, fetchFn });
      await assert.rejects(guard.fetch(url, { method, headers: {} }), /no permitida/);
      assert.deepEqual(dispatched, [], `${method} ${url}`);
      assert.equal(guard.rejected(), 1);
      assert.equal(guard.remaining(), 0);
      await assert.rejects(guard.fetch(`${BASE}/authenticate`, { method: 'POST', headers: {} }));
      assert.deepEqual(dispatched, []);
    }
  });

  test('al llegar al tope no despacha ninguna más, ni siquiera los reintentos del cliente', async () => {
    let page = 0;
    const { dispatched, fetchFn } = recorder((url) => {
      page += 1;
      return Response.json({ data: [{ deviceId: 'D1' }], next: `${url.split('?')[0]}?PageNumber=${page + 1}` });
    });
    const guard = new GuardedTiveFetch({ baseUrl: BASE, maxRequests: 3, fetchFn });
    const client = new HttpTiveApiClient({
      config: {
        clientId: 'cid',
        clientSecret: 'test-secret',
        accountId: 1,
        baseUrl: BASE,
        timeoutMs: 10_000,
        tokenRefreshMarginS: 60,
        readOnly: true,
      },
      fetchFn: guard.fetch,
      clock: { now: () => 1_000_000, sleep: () => Promise.resolve() },
    });
    await assert.rejects(client.getShipmentTrackerData('S1'));
    assert.equal(dispatched.length, 3);
    assert.equal(guard.used(), 3);
    assert.equal(guard.remaining(), 0);
    assert.equal(guard.rejected(), 0);
  });

  test('cuenta cada despacho, también el token y los reintentos', async () => {
    let calls = 0;
    const { dispatched, fetchFn } = recorder(() => {
      calls += 1;
      return calls === 1 ? new Response('', { status: 503 }) : Response.json({ data: [] });
    });
    const guard = new GuardedTiveFetch({ baseUrl: BASE, maxRequests: 10, fetchFn });
    const client = new HttpTiveApiClient({
      config: {
        clientId: 'cid',
        clientSecret: 'test-secret',
        accountId: 1,
        baseUrl: BASE,
        timeoutMs: 10_000,
        tokenRefreshMarginS: 60,
      },
      fetchFn: guard.fetch,
      clock: { now: () => 1_000_000, sleep: () => Promise.resolve() },
    });
    await client.getShipmentTrackerData('S1');
    assert.equal(dispatched.length, 3);
    assert.equal(guard.used(), 3);
    assert.deepEqual(guard.httpStatuses(), {
      'POST /authenticate 200': 1,
      'GET /Shipments/{shipmentId}/trackerData 503': 1,
      'GET /Shipments/{shipmentId}/trackerData 200': 1,
    });
  });
});
