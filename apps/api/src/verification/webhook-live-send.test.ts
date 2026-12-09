import assert from 'node:assert/strict';
import { test } from 'node:test';
import { sendDemoExamples } from './webhook-live-send.ts';
import { verifyTiveSignature } from '@/ingestion/infrastructure/tive-signature.ts';

test('R1: el comando demo envía tres ejemplos firmados y crea una alerta nueva en cada ejecución', async () => {
  const secret = 'demo-key-for-test-only';
  const now = new Date('2026-12-08T12:30:00Z');
  const alertIds = new Set();
  for (const attempt of [0, 1]) {
    const seen: Record<string, unknown>[] = [];
    const statuses = await sendDemoExamples(secret, 3000, now, async (url, init) => {
      assert.equal(url, 'http://127.0.0.1:3000/webhooks/tive');
      assert.equal(init.redirect, 'error');
      const bytes = new Uint8Array(init.body);
      assert.ok(
        verifyTiveSignature({
          secret,
          rawBody: bytes,
          header: new Headers(init.headers).get('x-tive-signature'),
        }),
      );
      seen.push(JSON.parse(new TextDecoder().decode(bytes)));
      return new Response(null, { status: 200 });
    });
    assert.deepEqual(statuses, [200, 200, 200]);
    assert.equal(seen[0]?.Shipment, null);
    assert.ok(seen[1]?.Shipment);
    const alert = seen[2]?.Alert as { AlertId: string; IsClosed: boolean };
    assert.equal(alert.IsClosed, false);
    assert.equal(seen[2]?.RealDate, now.toISOString());
    assert.equal(alertIds.has(alert.AlertId), false, String(attempt));
    alertIds.add(alert.AlertId);
  }
});
