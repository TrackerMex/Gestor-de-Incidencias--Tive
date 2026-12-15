import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { Report, Settings } from './supervision-types.ts';
import { getSelection, startAudit, getRun, updateRun, SupervisionError } from './supervision-api.ts';
import { countLegs, settingsDiffer, valueText } from './supervision-view.ts';

test('R2 R11 (#29) transport keeps account keys out of URLs, scoped to the active request', async (t) => {
  const signal = new AbortController().signal;
  const calls: string[] = [];
  t.mock.method(globalThis, 'fetch', async (path: RequestInfo | URL, init?: RequestInit) => {
    assert.equal(init?.signal, signal);
    assert.equal(init?.cache, 'no-store');
    assert.equal(init?.credentials, 'same-origin');
    calls.push([init?.method, path, init?.body].join(' '));
    return Response.json({});
  });
  await getSelection(signal);
  await startAudit(['secretKey'], signal);
  await getRun('id/x', signal);
  await updateRun('id/x', 'secretKey', 'continue', signal);
  assert.deepEqual(calls, [
    'GET /api/admin/tive-supervision/accounts ',
    'POST /api/admin/tive-supervision/runs {"keys":["secretKey"]}',
    'GET /api/admin/tive-supervision/runs/id%2Fx ',
    'POST /api/admin/tive-supervision/runs/id%2Fx {"key":"secretKey","action":"continue"}',
  ]);
});

test('R5 R11 (#29) preserves backoff without surfacing response bodies', async (t) => {
  t.mock.method(
    globalThis,
    'fetch',
    async () => new Response('sensitive', { status: 429, headers: { 'retry-after': '21' } }),
  );
  await assert.rejects(
    getSelection(new AbortController().signal),
    (error: unknown) =>
      error instanceof SupervisionError && error.seconds === 21 && !String(error).includes('sensitive'),
  );
});

test('R6 (#29) distinguishes unavailable, off and zero in preset settings', () => {
  const settings: Settings = { assignees: 0, notifyWhenActive: false, notifyAllCollaborators: null, triggers: [] };
  assert.equal(settingsDiffer(settings, { ...settings }), false);
  assert.equal(settingsDiffer(settings, { ...settings, assignees: 1 }), true);
  assert.equal(settingsDiffer(settings, null), false);
  assert.equal(valueText(0), '0');
  assert.equal(valueText(false), 'No');
  assert.equal(valueText(null), 'Sin dato');
});

test('R7 R8 (#29) one leg counts once for several devices, preserving separate shipments', () => {
  const rows: Pick<Report['legs'][number], 'shipment' | 'leg'>[] = [
    { shipment: 'Norte', leg: 'Tramo 1' },
    { shipment: 'Norte', leg: 'Tramo 1' },
    { shipment: 'Norte', leg: 'Tramo 2' },
    { shipment: 'Sur', leg: 'Tramo 1' },
  ];
  assert.equal(countLegs(rows), 3);
});
