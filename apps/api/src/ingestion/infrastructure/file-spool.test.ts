import { describe, test, beforeEach, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, readdir, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { randomUUID } from 'node:crypto';
import { FileSpoolStore } from './file-spool.ts';
import { SpoolUnavailableError } from '../domain/spool-store.ts';

let dir = '';
let spool: FileSpoolStore;

beforeEach(async () => {
  dir = await mkdtemp(path.join(tmpdir(), 'tive-spool-test-'));
  spool = new FileSpoolStore(dir);
});

afterEach(async () => {
  await rm(dir, { recursive: true, force: true });
});

const deliveryOf = (body: string) => ({
  receiptId: randomUUID(),
  receivedAt: new Date('2026-12-07T12:00:00.000Z'),
  rawBody: new TextEncoder().encode(body),
});

describe('R6: el respaldo guarda receipt_id, received_at y bytes durables', () => {
  test('save publica un archivo con los tres campos y list lo devuelve', async () => {
    const input = deliveryOf('{"a":"á"}');
    await spool.save(input);
    const names = await readdir(dir);
    assert.deepEqual(names, [`${input.receiptId}.json`]);
    const { deliveries, corrupt } = await spool.list();
    assert.deepEqual(corrupt, []);
    assert.equal(deliveries.length, 1);
    const found = deliveries[0];
    assert.ok(found !== undefined);
    assert.equal(found.receiptId, input.receiptId);
    assert.equal(found.receivedAt.toISOString(), '2026-12-07T12:00:00.000Z');
    assert.deepEqual(found.rawBody, input.rawBody);
  });

  test('tras guardar no quedan temporales y remove retira el pendiente', async () => {
    const input = deliveryOf('{}');
    await spool.save(input);
    assert.equal((await readdir(dir)).filter((n) => n.endsWith('.tmp')).length, 0);
    await spool.remove(input.receiptId);
    assert.deepEqual(await readdir(dir), []);
    const { deliveries } = await spool.list();
    assert.equal(deliveries.length, 0);
    await spool.remove(input.receiptId);
  });

  test('archivos corruptos se conservan, se reportan y no bloquean a los válidos', async () => {
    const valid = deliveryOf('{"ok":true}');
    await spool.save(valid);
    await writeFile(path.join(dir, 'bad-json.json'), '{no json');
    await writeFile(path.join(dir, 'bad-shape.json'), '{"receipt_id":123}');
    await writeFile(path.join(dir, 'bad-date.json'), JSON.stringify({ receipt_id: 'r', received_at: 'ayer', body_base64: 'e30=' }));
    await writeFile(path.join(dir, 'leftover.tmp'), 'a medias');
    const { deliveries, corrupt } = await spool.list();
    assert.equal(deliveries.length, 1);
    assert.deepEqual([...corrupt].sort(), ['bad-date.json', 'bad-json.json', 'bad-shape.json']);
    assert.ok((await readdir(dir)).includes('bad-json.json'), 'el corrupto se conserva para revisión');
  });

  test('directorio inexistente lista vacío; ruta no escribible lanza SpoolUnavailableError', async () => {
    const missing = new FileSpoolStore(path.join(dir, 'no-existe'));
    assert.deepEqual(await missing.list(), { deliveries: [], corrupt: [] });
    const filePath = path.join(dir, 'un-archivo');
    await writeFile(filePath, 'x');
    const blocked = new FileSpoolStore(path.join(filePath, 'dentro'));
    await assert.rejects(blocked.save(deliveryOf('{}')), SpoolUnavailableError);
  });
});
