import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { createHmac } from 'node:crypto';
import type { ReceivedDelivery } from '@/ingestion/domain/received-delivery.ts';
import type { ReceiptStore } from '@/ingestion/domain/receipt-store.ts';
import type { SpoolStore } from '@/ingestion/domain/spool-store.ts';
import type { IngestionLogEntry } from '@/ingestion/domain/ingestion-log.ts';
import { ingestionRoutes, type IngestionRouteDeps } from './ingestion.routes.ts';

const SECRET = 'test-webhook-secret';
const MAX_BODY = 1_048_576;

const sign = (secret: string, timestamp: string, raw: string): string => {
  const v1 = createHmac('sha256', Buffer.from(secret, 'utf8'))
    .update(`${timestamp}.${raw}`, 'utf8')
    .digest('base64');
  return `t=${timestamp},v1=${v1}`;
};

const SIGNED = (body: string, secret = SECRET, timestamp = '2026-12-07 12:00:00Z'): Record<string, string> => ({
  'content-type': 'application/json',
  'x-tive-signature': sign(secret, timestamp, body),
});

interface RouteFakes {
  readonly storeCalls: ReceivedDelivery[];
  readonly spoolCalls: ReceivedDelivery[];
  readonly logs: IngestionLogEntry[];
  readonly deps: IngestionRouteDeps;
  failStore(): void;
  failSpool(): void;
  deferStore(): () => void;
}

const makeRouteFakes = (overrides: Partial<IngestionRouteDeps> = {}): RouteFakes => {
  const storeCalls: ReceivedDelivery[] = [];
  const spoolCalls: ReceivedDelivery[] = [];
  const logs: IngestionLogEntry[] = [];
  let storeBehavior: () => Promise<'stored' | 'duplicate'> = () => Promise.resolve('stored');
  let spoolBehavior: () => Promise<void> = () => Promise.resolve();
  let releaseStore: () => void = () => {};
  const fakes: RouteFakes = {
    storeCalls,
    spoolCalls,
    logs,
    deps: {
      secret: SECRET,
      maxBodyBytes: MAX_BODY,
      ports: {
        store: {
          save: (d: ReceivedDelivery) => {
            storeCalls.push(d);
            return storeBehavior();
          },
        } satisfies ReceiptStore,
        spool: {
          save: (d: ReceivedDelivery) => {
            spoolCalls.push(d);
            return spoolBehavior();
          },
          list: () => Promise.resolve({ deliveries: [], corrupt: [] }),
          remove: () => Promise.resolve(),
        } satisfies SpoolStore,
        log: { log: (entry: IngestionLogEntry) => void logs.push(entry) },
        dbTimeoutMs: 50,
      },
      ...overrides,
    },
    failStore: () => {
      storeBehavior = () => Promise.reject(new Error('db down'));
    },
    failSpool: () => {
      spoolBehavior = () => Promise.reject(new Error('disk down'));
    },
    deferStore: () => {
      storeBehavior = () => new Promise<'stored' | 'duplicate'>((resolve) => {
        releaseStore = () => resolve('stored');
      });
      return () => releaseStore();
    },
  };
  return fakes;
};

const post = (body: string | Uint8Array | null, headers: Record<string, string> = {}): Request =>
  // La ruta vive en '/', el prefijo /webhooks/tive lo pone app.route.
  new Request('http://localhost/', { method: 'POST', headers, body });

describe('R2: firma inválida o ausente con secreto configurado → 401 sin escribir', () => {
  test('sin encabezado responde 401 con cuerpo vacío y cero escrituras', async () => {
    const fakes = makeRouteFakes();
    const res = await ingestionRoutes(fakes.deps).request(post('{"a":1}'));
    assert.equal(res.status, 401);
    assert.equal(await res.text(), '');
    assert.equal(fakes.storeCalls.length, 0);
    assert.equal(fakes.spoolCalls.length, 0);
    assert.deepEqual(fakes.logs, [{ category: 'rejected_auth', httpStatus: 401 }]);
  });

  test('formato inválido y HMAC incorrecto responden 401 sin escribir', async () => {
    for (const header of [
      't=2026-12-07 12:00:00Z',
      't=2026-12-07 12:00:00Z,v1=AAAA',
      sign('otro-secreto', '2026-12-07 12:00:00Z', '{"a":1}'),
    ]) {
      const fakes = makeRouteFakes();
      const res = await ingestionRoutes(fakes.deps).request(
        post('{"a":1}', { 'x-tive-signature': header }),
      );
      assert.equal(res.status, 401, `debió rechazar ${header}`);
      assert.equal(fakes.storeCalls.length, 0);
      assert.equal(fakes.spoolCalls.length, 0);
    }
  });
});

describe('R3: sin secreto la ingesta está deshabilitada → 503 sin leer ni escribir', () => {
  for (const secret of [undefined, '']) {
    test(`secreto ${secret === undefined ? 'ausente' : 'vacío'}: 503 con cuerpo vacío`, async () => {
      const fakes = makeRouteFakes({ secret });
      const res = await ingestionRoutes(fakes.deps).request(post('{"a":1}', SIGNED('{"a":1}')));
      assert.equal(res.status, 503);
      assert.equal(await res.text(), '');
      assert.equal(fakes.storeCalls.length, 0);
      assert.equal(fakes.spoolCalls.length, 0);
      assert.deepEqual(fakes.logs, [{ category: 'disabled', httpStatus: 503 }]);
    });
  }
});

describe('R5: cuerpo inválido con firma válida → 400 sin escribir', () => {
  test('JSON truncado, UTF-8 inválido, array y null responden 400', async () => {
    const cases: Array<[string, string]> = [
      ['truncado', '{"a":'],
      ['array', '[]'],
      ['null', 'null'],
      ['escalar', '42'],
    ];
    for (const [name, body] of cases) {
      const fakes = makeRouteFakes();
      const res = await ingestionRoutes(fakes.deps).request(post(body, SIGNED(body)));
      assert.equal(res.status, 400, `debió rechazar ${name}`);
      assert.equal(await res.text(), '');
      assert.equal(fakes.storeCalls.length, 0);
      assert.equal(fakes.spoolCalls.length, 0);
    }
    const fakes = makeRouteFakes();
    const invalidUtf8 = new Uint8Array([0xff, 0xfe]);
    const timestamp = '2026-12-07 12:00:00Z';
    const v1 = createHmac('sha256', Buffer.from(SECRET, 'utf8'))
      .update(Buffer.from(`${timestamp}.`))
      .update(invalidUtf8)
      .digest('base64');
    const res = await ingestionRoutes(fakes.deps).request(
      new Request('http://localhost/', {
        method: 'POST',
        headers: { 'x-tive-signature': `t=${timestamp},v1=${v1}` },
        body: invalidUtf8,
      }),
    );
    assert.equal(res.status, 400);
    assert.equal(fakes.storeCalls.length, 0);
  });
});

describe('R4: firma válida y objeto JSON → 200 después de confirmar', () => {
  test('almacena, responde 200 con cuerpo vacío y registra stored', async () => {
    const fakes = makeRouteFakes();
    const body = '{"EntityName":"probe","Alert":{"AlertId":"a1"}}';
    const res = await ingestionRoutes(fakes.deps).request(post(body, SIGNED(body)));
    assert.equal(res.status, 200);
    assert.equal(await res.text(), '');
    assert.equal(fakes.storeCalls.length, 1);
    const saved = fakes.storeCalls[0] as ReceivedDelivery;
    assert.match(saved.receiptId, /^[0-9a-f-]{36}$/);
    assert.ok(saved.receivedAt instanceof Date);
    assert.deepEqual(saved.rawBody, new TextEncoder().encode(body));
    assert.equal(fakes.spoolCalls.length, 0);
    assert.deepEqual(fakes.logs, [
      { receipt_id: saved.receiptId, category: 'stored', httpStatus: 200 },
    ]);
  });

  test('no responde antes de confirmar el primario', async () => {
    const fakes = makeRouteFakes();
    const release = fakes.deferStore();
    const body = '{"a":1}';
    let settled = false;
    const pending = Promise.resolve(
      ingestionRoutes(fakes.deps).request(post(body, SIGNED(body))),
    ).then((res) => {
      settled = true;
      return res;
    });
    await new Promise((resolve) => setTimeout(resolve, 50));
    assert.equal(settled, false, 'respondió antes de confirmar');
    assert.equal(fakes.logs.length, 0);
    release();
    const res = await pending;
    assert.equal(res.status, 200);
  });
});

describe('R11 (ruta): exceso sobre 1 MiB → 413 sin escribir; el límite exacto pasa', () => {
  test('objeto en el límite con firma válida responde 200', async () => {
    const fakes = makeRouteFakes();
    const body = `{"p":"${'x'.repeat(1_048_576 - 8)}"}`;
    assert.equal(new TextEncoder().encode(body).byteLength, 1_048_576);
    const res = await ingestionRoutes(fakes.deps).request(post(body, SIGNED(body)));
    assert.equal(res.status, 200);
    assert.equal(fakes.storeCalls.length, 1);
  });

  test('un byte de más responde 413 con cuerpo vacío y cero escrituras', async () => {
    const fakes = makeRouteFakes();
    const body = `{"p":"${'x'.repeat(1_048_576 - 7)}"}`;
    assert.equal(new TextEncoder().encode(body).byteLength, 1_048_577);
    const res = await ingestionRoutes(fakes.deps).request(post(body, SIGNED(body)));
    assert.equal(res.status, 413);
    assert.equal(await res.text(), '');
    assert.equal(fakes.storeCalls.length, 0);
    assert.equal(fakes.spoolCalls.length, 0);
    assert.deepEqual(fakes.logs, [{ category: 'rejected_limit', httpStatus: 413 }]);
  });
});

describe('R9 (ruta): si el guardado falla en ambos destinos → 500 genérico', () => {
  test('store y spool fallan: 500 con mensaje fijo y sin filtraciones', async () => {
    const fakes = makeRouteFakes();
    fakes.failStore();
    fakes.failSpool();
    const body = '{"a":1}';
    const res = await ingestionRoutes(fakes.deps).request(post(body, SIGNED(body)));
    assert.equal(res.status, 500);
    assert.equal(await res.text(), '{"error":"ingestion_failed"}');
  });
});
