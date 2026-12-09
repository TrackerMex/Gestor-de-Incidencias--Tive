import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { InMemoryGapMetrics } from './in-memory-gap-metrics.ts';
import type { GapMotive, GapProposal } from '@/gap-detection/domain/gap-types.ts';

/** R11: métricas y logs con etiquetas cerradas, sin IDs ni secretos. */
describe('R11: la observabilidad solo usa campos acotados', () => {
  test('conteos por motivo, alcance y resultado; gauges sin convertir desconocido en cero', () => {
    const metrics = new InMemoryGapMetrics({ log: () => {} });
    metrics.setReceptionAgeMs(null);
    metrics.setActiveShipments(null);
    metrics.setEligibleDevices(0);
    const snapshot = metrics.snapshot();
    assert.equal(snapshot.receptionAgeMs, null);
    assert.equal(snapshot.activeShipments, null);
    assert.equal(snapshot.eligibleDevices, 0);
    const proposals: Array<[GapMotive, 'full' | 'shipment', GapProposal['result']]> = [
      ['startup', 'full', 'accepted'],
      ['webhook_silence', 'full', 'busy'],
      ['device_gap', 'shipment', 'cooldown'],
      ['device_gap', 'shipment', 'covered'],
      ['webhook_silence', 'full', 'missing_context'],
      ['device_gap', 'shipment', 'unavailable'],
    ];
    for (const [motive, scope, result] of proposals) metrics.countProposal(motive, scope, result);
    metrics.alarm('global_silence');
    metrics.alarm('device_gap');
    metrics.cause('probe_error');
    const after = metrics.snapshot();
    assert.equal(after.proposals['startup|full|accepted'], 1);
    assert.equal(after.proposals['webhook_silence|full|busy'], 1);
    assert.equal(after.proposals['device_gap|shipment|cooldown'], 1);
    assert.equal(after.proposals['device_gap|shipment|covered'], 1);
    assert.equal(after.proposals['webhook_silence|full|missing_context'], 1);
    assert.equal(after.proposals['device_gap|shipment|unavailable'], 1);
    assert.equal(after.alarms['global_silence'], 1);
    assert.equal(after.alarms['device_gap'], 1);
    assert.equal(after.causes['probe_error'], 1);
  });

  test('ni el snapshot ni los logs contienen IDs de envíos o secretos', () => {
    const lines: string[] = [];
    const metrics = new InMemoryGapMetrics({ log: (entry) => lines.push(JSON.stringify(entry)) });
    metrics.alarm('device_gap');
    metrics.countProposal('device_gap', 'shipment', 'accepted');
    metrics.cause('reception_error');
    const dumped = JSON.stringify([metrics.snapshot(), ...lines]);
    assert.ok(!dumped.includes('SECRETO'));
    assert.ok(!dumped.includes('ship-'));
  });
});
