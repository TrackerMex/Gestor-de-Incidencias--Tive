import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { HttpTiveApiClient } from '@/tive-api/infrastructure/http-tive-api-client.ts';
import type { FetchFn } from '@/tive-api/infrastructure/tive-transport.ts';
import { mapTrackerReading } from '@/reconciliation/domain/reconciliation-rest-mapper.ts';
import { restSample, restSampleText } from '@/test-support/rest-samples.ts';

/** Cliente de #5 con un `fetch` falso que sirve la muestra real de `trackerData` (#24, R21). */
const sampleClient = (): HttpTiveApiClient => {
  const fetchFn: FetchFn = (url) =>
    Promise.resolve(
      url.endsWith('/authenticate')
        ? Response.json({ access_token: 'tok', expires_in: 3600 })
        : new Response(restSampleText('shipment-tracker-data.json'), { status: 200 }),
    );
  return new HttpTiveApiClient({
    config: {
      clientId: 'cid',
      clientSecret: 'test-secret',
      accountId: 1,
      baseUrl: 'https://tive.fixture.test/public/v3',
      timeoutMs: 10_000,
      tokenRefreshMarginS: 60,
    },
    fetchFn,
    clock: { now: () => 1_000_000, sleep: () => Promise.resolve() },
  });
};

describe('R7 (#24): de la muestra real de trackerData a la lectura normalizada', () => {
  test('el segundo punto mapeado por el cliente da la lectura con ubicación y raw igual al original', async () => {
    const [, second] = await sampleClient().getShipmentTrackerData('muestra-200');
    assert.ok(second !== undefined);
    const reading = mapTrackerReading(second, 'muestra-200');
    assert.equal(reading?.source, 'api');
    assert.equal(reading.latitude, 10.002);
    assert.equal(reading.longitude, -20.002);
    assert.equal(reading.locationAddress, 'muestra-204');
    assert.equal(reading.locationMethod, 'wifi');
    assert.deepEqual(reading.entryTime, new Date('2025-11-04T15:28:57Z'));
    const sample = restSample('shipment-tracker-data.json') as { data: unknown[] };
    assert.deepEqual(reading.raw, sample.data[1]);
  });
});
