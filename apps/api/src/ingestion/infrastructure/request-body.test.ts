import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { parseJsonObject, readCappedBody } from './request-body.ts';

const LIMIT = 1_048_576;

const objectOfSize = (size: number): Uint8Array => {
  const padding = 'x'.repeat(Math.max(0, size - 8));
  return new TextEncoder().encode(`{"p":"${padding}"}`);
};

const streamRequest = (bytes: Uint8Array, withLength: boolean): Request => {
  const stream = new ReadableStream<Uint8Array>({
    start: (controller) => {
      controller.enqueue(bytes);
      controller.close();
    },
  });
  const headers = withLength ? { 'content-length': String(bytes.byteLength) } : {};
  return new Request('http://localhost/webhooks/tive', {
    method: 'POST',
    headers,
    body: stream,
    // @ts-expect-error duplex es obligatorio en undici para cuerpos con stream
    duplex: 'half',
  });
};

describe('R11: el cuerpo HTTP está limitado a 1 MiB', () => {
  test('un objeto de exactamente 1 048 576 bytes se lee íntegro', async () => {
    const bytes = objectOfSize(LIMIT);
    assert.equal(bytes.byteLength, LIMIT);
    const result = await readCappedBody(streamRequest(bytes, true), LIMIT);
    assert.equal(result.ok, true);
    if (result.ok) assert.deepEqual(result.bytes, bytes);
  });

  test('un cuerpo de 1 048 577 bytes se rechaza sin leerlo entero', async () => {
    const result = await readCappedBody(streamRequest(objectOfSize(LIMIT + 1), true), LIMIT);
    assert.equal(result.ok, false);
    if (!result.ok) assert.equal(result.reason, 'too_large');
  });

  test('el exceso también se rechaza sin Content-Length', async () => {
    const result = await readCappedBody(streamRequest(objectOfSize(LIMIT + 1), false), LIMIT);
    assert.equal(result.ok, false);
    if (!result.ok) assert.equal(result.reason, 'too_large');
  });

  test('un stream que falla al leer se marca ilegible', async () => {
    const broken = new Request('http://localhost/webhooks/tive', {
      method: 'POST',
      body: new ReadableStream<Uint8Array>({
        start: (controller) => controller.error(new Error('reset')),
      }),
      // @ts-expect-error duplex es obligatorio en undici para cuerpos con stream
      duplex: 'half',
    });
    const result = await readCappedBody(broken, LIMIT);
    assert.equal(result.ok, false);
  });
});

describe('R5: el cuerpo debe ser un objeto JSON UTF-8 válido (parseo)', () => {
  test('objeto válido con UTF-8 se acepta', () => {
    const result = parseJsonObject(new TextEncoder().encode('{"a":"á","b":[1,null]}'));
    assert.equal(result.ok, true);
  });

  test('JSON truncado y UTF-8 inválido se rechazan', () => {
    assert.equal(parseJsonObject(new TextEncoder().encode('{"a":')).ok, false);
    assert.equal(parseJsonObject(new Uint8Array([0xff, 0xfe])).ok, false);
  });

  test('arrays, escalares y null como raíz se rechazan', () => {
    for (const root of ['[]', '"x"', '42', 'null', 'true']) {
      assert.equal(
        parseJsonObject(new TextEncoder().encode(root)).ok,
        false,
        `debió rechazar ${root}`,
      );
    }
  });
});
