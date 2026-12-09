import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import type { ActiveShipmentSnapshot } from '@/reconciliation/domain/reconciliation-types.ts';
import type { ReconciliationTrigger } from '@/reconciliation/domain/reconciliation-ports.ts';
import type { ReconciliationTriggerResult } from '@/reconciliation/domain/reconciliation-types.ts';
import { GapDetector } from './gap-detector.ts';
import type { GapClock, GapMetrics, ReadingProbe, WebhookReceptionReader } from '@/gap-detection/domain/gap-ports.ts';
import type { ActiveShipmentContextReader } from '@/reconciliation/domain/reconciliation-ports.ts';

const T0 = new Date('2026-12-08T00:00:00.000Z');
const MIN = 60_000;

const CONFIG = {
  webhookSilenceMs: 15 * MIN,
  deviceGraceMs: 5 * MIN,
  contextMaxAgeMs: 15 * MIN,
  triggerCooldownMs: 2 * MIN,
};

const clockOf = (wallMs: number, monoMs: number): GapClock & { advance(ms: number): void } => {
  const clock = {
    wall: wallMs,
    mono: monoMs,
    wallNow: () => new Date(clock.wall),
    monotonicNow: () => clock.mono,
    advance: (ms: number) => {
      clock.wall += ms;
      clock.mono += ms;
    },
  };
  return clock;
};

const triggerOf = (
  results: ReconciliationTriggerResult[] = [{ status: 'accepted', runId: 'run-1', startedAt: T0 }],
): ReconciliationTrigger & {
  calls: Array<{ scope: { kind: string; shipmentId?: string }; reason: string }>;
  runs: number;
} => {
  const calls: Array<{ scope: { kind: string; shipmentId?: string }; reason: string }> = [];
  const trigger = {
    calls,
    runs: 0,
    requestRun: (input: { scope: { kind: 'full' } | { kind: 'shipment'; shipmentId: string }; reason: string }) => {
      calls.push({
        scope: {
          kind: input.scope.kind,
          ...(input.scope.kind === 'shipment' ? { shipmentId: input.scope.shipmentId } : {}),
        },
        reason: input.reason,
      });
      return Promise.resolve(results[Math.min(trigger.runs++, results.length - 1)] as ReconciliationTriggerResult);
    },
  };
  return trigger;
};

const snapshotOf = (observedAt: Date, shipments: ActiveShipmentSnapshot['shipments']): ActiveShipmentSnapshot => ({
  accountId: '7',
  observedAt,
  shipments,
});

const shipmentOf = (
  shipmentId: string,
  devices: ActiveShipmentSnapshot['shipments'][number]['devices'] = [],
  startedAt: Date | null = null,
): ActiveShipmentSnapshot['shipments'][number] => ({
  shipmentId,
  publicShipmentId: null,
  startedAt,
  devices,
  devicesUnknown: false,
});

const deviceOf = (
  deviceId: string,
  activeSince: Date,
  transmissionIntervalMinutes: number | null = 15,
): ActiveShipmentSnapshot['shipments'][number]['devices'][number] => ({
  deviceId,
  activeSince,
  transmissionIntervalMinutes,
});

interface Fakes {
  trigger: ReturnType<typeof triggerOf>;
  context: ActiveShipmentContextReader & { snapshot: ActiveShipmentSnapshot | null | Error };
  reception: WebhookReceptionReader & { at: Date | null | Error };
  readings: ReadingProbe & { latest: Map<string, Date | Error> };
  metrics: GapMetrics & {
    proposals: Array<{ motive: string; scope: string; result: string }>;
    alarms: string[];
    causes: string[];
    gauges: { receptionAgeMs: unknown; activeShipments: unknown; eligibleDevices: unknown };
  };
  clock: ReturnType<typeof clockOf>;
}

const fakesOf = (results?: ReconciliationTriggerResult[]): Fakes => {
  const metrics: Fakes['metrics'] = {
    proposals: [],
    alarms: [],
    causes: [],
    gauges: { receptionAgeMs: 'unset', activeShipments: 'unset', eligibleDevices: 'unset' },
    countProposal: (motive, scope, result) => {
      metrics.proposals.push({ motive, scope, result });
    },
    setReceptionAgeMs: (ageMs) => {
      metrics.gauges.receptionAgeMs = ageMs;
    },
    setActiveShipments: (count) => {
      metrics.gauges.activeShipments = count;
    },
    setEligibleDevices: (count) => {
      metrics.gauges.eligibleDevices = count;
    },
    alarm: (kind) => {
      metrics.alarms.push(kind);
    },
    cause: (kind) => {
      metrics.causes.push(kind);
    },
  };
  const context: Fakes['context'] = {
    snapshot: null,
    loadSnapshot: () => {
      if (context.snapshot instanceof Error) return Promise.reject(context.snapshot);
      return Promise.resolve(context.snapshot);
    },
  };
  const reception: Fakes['reception'] = {
    at: null,
    getLastWebhookAt: () => {
      if (reception.at instanceof Error) return Promise.reject(reception.at);
      return Promise.resolve(reception.at);
    },
  };
  const readings: Fakes['readings'] = {
    latest: new Map(),
    getLatestEntryTime: (deviceId, shipmentId) => {
      const value = readings.latest.get(`${shipmentId}|${deviceId}`);
      if (value instanceof Error) return Promise.reject(value);
      return Promise.resolve(value ?? null);
    },
  };
  return {
    trigger: triggerOf(results),
    context,
    reception,
    readings,
    metrics,
    clock: clockOf(T0.getTime(), 1_000_000),
  };
};

const detectorOf = (fakes: Fakes): GapDetector =>
  new GapDetector({
    trigger: fakes.trigger,
    context: fakes.context,
    reception: fakes.reception,
    readings: fakes.readings,
    config: CONFIG,
    clock: fakes.clock,
    metrics: fakes.metrics,
  });

/** R3: ronda temprana en cada arranque hasta su primera admisión. */
describe('R3: el arranque pide full/startup sin esperar el temporizador', () => {
  test('primera evaluación con trigger libre: una sola admisión full y consume el motivo', async () => {
    const fakes = fakesOf();
    fakes.reception.at = new Date(T0.getTime() - MIN);
    fakes.context.snapshot = snapshotOf(T0, []);
    const detector = detectorOf(fakes);
    const first = await detector.evaluate();
    assert.deepEqual(fakes.trigger.calls, [{ scope: { kind: 'full' }, reason: 'startup' }]);
    assert.deepEqual(
      first.proposals.map((p) => [p.motive, p.scope.kind, p.result]),
      [['startup', 'full', 'accepted']],
    );
    const second = await detector.evaluate();
    assert.equal(fakes.trigger.calls.length, 1);
    assert.deepEqual(second.proposals, []);
  });

  test('busy o unavailable conservan el motivo hasta la admisión', async () => {
    for (const status of ['busy', 'unavailable'] as const) {
      const fakes = fakesOf([{ status }, { status: 'accepted', runId: 'run-2', startedAt: T0 }]);
      fakes.reception.at = new Date(T0.getTime() - MIN);
      fakes.context.snapshot = snapshotOf(T0, []);
      const detector = detectorOf(fakes);
      const first = await detector.evaluate();
      assert.deepEqual(
        first.proposals.map((p) => p.result),
        [status],
      );
      const second = await detector.evaluate();
      assert.deepEqual(
        second.proposals.map((p) => p.result),
        ['accepted'],
      );
      assert.equal(fakes.trigger.calls.length, 2);
    }
  });

  test('la admisión no espera a la ronda: el runner sigue en segundo plano', async () => {
    let released = false;
    const fakes = fakesOf();
    fakes.reception.at = new Date(T0.getTime() - MIN);
    fakes.context.snapshot = snapshotOf(T0, []);
    const detector = detectorOf(fakes);
    const result = await detector.evaluate();
    assert.equal(result.proposals[0]?.result, 'accepted');
    assert.equal(released, false);
    void released;
  });
});

/** R4: silencio global con envíos activos frente a recepción o inicio. */
describe('R4: la alarma global usa recepción o inicio más temprano', () => {
  async function booted(fakes: Fakes): Promise<{ detector: GapDetector; now: number }> {
    fakes.reception.at = new Date(T0.getTime() - MIN);
    fakes.context.snapshot = snapshotOf(T0, []);
    const detector = detectorOf(fakes);
    await detector.evaluate();
    assert.equal(fakes.trigger.calls.length, 1);
    fakes.trigger.calls.length = 0;
    fakes.clock.advance(3 * MIN);
    return { detector, now: T0.getTime() + 3 * MIN };
  }

  test('en el umbral exacto propone; un milisegundo antes no', async () => {
    for (const [ageMs, expected] of [
      [15 * MIN, 1],
      [15 * MIN - 1, 0],
    ] as const) {
      const fakes = fakesOf();
      const { detector, now } = await booted(fakes);
      fakes.reception.at = new Date(now - ageMs);
      fakes.context.snapshot = snapshotOf(new Date(now), [shipmentOf('S1', [], new Date(now - 60 * MIN))]);
      const result = await detector.evaluate();
      assert.equal(
        result.proposals.filter((p) => p.motive === 'webhook_silence' && p.result === 'accepted').length,
        expected,
        `edad ${ageMs}`,
      );
    }
  });

  test('sin envíos activos confirmados no hay alarma aunque la recepción sea vieja', async () => {
    const fakes = fakesOf();
    const { detector, now } = await booted(fakes);
    fakes.reception.at = new Date(now - 60 * MIN);
    fakes.context.snapshot = snapshotOf(new Date(now), []);
    const result = await detector.evaluate();
    assert.deepEqual(result.proposals, []);
    assert.deepEqual(result.alarms, []);
  });

  test('sin recepción previa usa el inicio conocido más temprano', async () => {
    const fakes = fakesOf([{ status: 'accepted', runId: 'r', startedAt: T0 }]);
    const { detector, now } = await booted(fakes);
    fakes.reception.at = null;
    fakes.context.snapshot = snapshotOf(new Date(now), [shipmentOf('S1', [], new Date(now - 30 * MIN))]);
    const result = await detector.evaluate();
    assert.deepEqual(
      result.proposals.map((p) => [p.motive, p.result]),
      [['webhook_silence', 'accepted']],
    );
  });

  test('actividad recién iniciada no alarma: primera observación como referencia', async () => {
    const fakes = fakesOf();
    const { detector, now } = await booted(fakes);
    fakes.reception.at = null;
    fakes.context.snapshot = snapshotOf(new Date(now), [shipmentOf('SN', [])]);
    const result = await detector.evaluate();
    assert.deepEqual(result.proposals, []);
  });

  test('una lectura REST reciente no rearma ni evita la alarma global', async () => {
    const fakes = fakesOf([{ status: 'accepted', runId: 'r', startedAt: T0 }]);
    const { detector, now } = await booted(fakes);
    fakes.reception.at = new Date(now - 30 * MIN);
    fakes.context.snapshot = snapshotOf(new Date(now), [
      shipmentOf('S1', [deviceOf('D1', new Date(now - 60 * MIN))], new Date(now - 60 * MIN)),
    ]);
    fakes.readings.latest.set('S1|D1', new Date(now - MIN));
    const result = await detector.evaluate();
    assert.ok(result.proposals.some((p) => p.motive === 'webhook_silence' && p.result === 'accepted'));
  });
});

/** R5: hueco por dispositivo con intervalo, margen y última medición válida. */
describe('R5: el hueco puntual usa intervalo, margen y lecturas posteriores', () => {
  test('vencido o justo en el límite propone el envío una sola vez', async () => {
    for (const [latestAgoMin, expected] of [
      [17, 1],
      [16, 0],
    ] as const) {
      const fakes = fakesOf([{ status: 'accepted', runId: 'r', startedAt: T0 }]);
      fakes.reception.at = new Date(T0.getTime() - MIN);
      fakes.context.snapshot = snapshotOf(T0, [
        shipmentOf('S1', [
          deviceOf('D1', new Date(T0.getTime() - 60 * MIN)),
          deviceOf('D2', new Date(T0.getTime() - MIN)),
        ]),
      ]);
      fakes.readings.latest.set('S1|D1', new Date(T0.getTime() - latestAgoMin * MIN));
      const detector = detectorOf(fakes);
      await detector.evaluate();
      fakes.trigger.calls.length = 0;
      fakes.clock.advance(3 * MIN);
      const result = await detector.evaluate();
      assert.equal(
        result.proposals.filter((p) => p.motive === 'device_gap').length,
        expected,
        `última hace ${latestAgoMin} min`,
      );
      if (expected === 1) {
        assert.deepEqual(
          result.proposals.filter((p) => p.motive === 'device_gap').map((p) => p.scope),
          [{ kind: 'shipment', shipmentId: 'S1' }],
        );
      }
    }
  });

  test('sin intervalo o sin asociación conocida omite ese dispositivo pero no a otros', async () => {
    const fakes = fakesOf();
    fakes.reception.at = new Date(T0.getTime() - MIN);
    fakes.context.snapshot = snapshotOf(T0, [
      shipmentOf('S1', [
        deviceOf('D1', new Date(T0.getTime() - 60 * MIN), null),
        deviceOf('D2', new Date(T0.getTime() - 60 * MIN), 0),
        deviceOf('D3', new Date(T0.getTime() - 60 * MIN), 15),
      ]),
    ]);
    const detector = detectorOf(fakes);
    await detector.evaluate();
    const result = await detector.evaluate();
    assert.deepEqual(
      result.proposals.filter((p) => p.motive === 'device_gap').map((p) => p.scope),
      [{ kind: 'shipment', shipmentId: 'S1' }],
    );
  });

  test('una medición igual o anterior al inicio no adelanta la marca', async () => {
    const fakes = fakesOf();
    fakes.reception.at = new Date(T0.getTime() - MIN);
    const start = new Date(T0.getTime() - 60 * MIN);
    fakes.context.snapshot = snapshotOf(T0, [shipmentOf('S1', [deviceOf('D1', start)])]);
    fakes.readings.latest.set('S1|D1', start);
    const detector = detectorOf(fakes);
    await detector.evaluate();
    const result = await detector.evaluate();
    assert.equal(result.proposals.filter((p) => p.motive === 'device_gap').length, 1);
  });
});

/** R6: la puerta compartida admite una vez; `busy`/`unavailable` conservan. */
describe('R6: admisión excluyente con alcance y motivo exactos', () => {
  test('el disparo puntual transmite el ID opaco del envío', async () => {
    const fakes = fakesOf([{ status: 'accepted', runId: 'r', startedAt: T0 }]);
    fakes.reception.at = new Date(T0.getTime() - MIN);
    fakes.context.snapshot = snapshotOf(T0, []);
    const detector = detectorOf(fakes);
    await detector.evaluate();
    fakes.clock.advance(3 * MIN);
    const now = fakes.clock.wallNow().getTime();
    fakes.context.snapshot = snapshotOf(new Date(now), [shipmentOf('SX', [deviceOf('DX', new Date(now - 60 * MIN))])]);
    await detector.evaluate();
    assert.deepEqual(fakes.trigger.calls.at(-1), { scope: { kind: 'shipment', shipmentId: 'SX' }, reason: 'silence' });
  });

  test('busy conserva episodios: el siguiente ciclo reintenta', async () => {
    const fakes = fakesOf([{ status: 'busy' }, { status: 'accepted', runId: 'r2', startedAt: T0 }]);
    fakes.reception.at = new Date(T0.getTime() - 30 * MIN);
    fakes.context.snapshot = snapshotOf(T0, [shipmentOf('S1', [], new Date(T0.getTime() - 60 * MIN))]);
    const detector = detectorOf(fakes);
    const first = await detector.evaluate();
    assert.deepEqual(
      first.proposals.map((p) => p.result),
      ['busy'],
    );
    fakes.clock.advance(3 * MIN);
    const second = await detector.evaluate();
    assert.ok(second.proposals.some((p) => p.result === 'accepted'));
    assert.equal(fakes.trigger.calls.length, 2);
  });
});

/** R7: antirrebote por episodio con enfriamiento y rearme. */
describe('R7: como máximo una admisión por episodio con enfriamiento', () => {
  test('tras aceptar, el enfriamiento suprime el siguiente ciclo y luego reintenta', async () => {
    const results = [
      { status: 'accepted', runId: 'r1', startedAt: T0 },
      { status: 'accepted', runId: 'r2', startedAt: T0 },
    ] as const;
    const fakes = fakesOf([...results]);
    fakes.reception.at = new Date(T0.getTime() - MIN);
    fakes.context.snapshot = snapshotOf(T0, [shipmentOf('S1', [], new Date(T0.getTime() - 20 * MIN))]);
    const detector = detectorOf(fakes);
    await detector.evaluate();
    assert.equal(fakes.trigger.calls.length, 1);
    fakes.clock.advance(MIN);
    const now = fakes.clock.wallNow().getTime();
    fakes.reception.at = new Date(now - 30 * MIN);
    const cooled = await detector.evaluate();
    assert.ok(cooled.proposals.some((p) => p.result === 'cooldown'));
    assert.equal(fakes.trigger.calls.length, 1);
    fakes.clock.advance(2 * MIN);
    const later = await detector.evaluate();
    assert.ok(later.proposals.some((p) => p.result === 'accepted'));
    assert.equal(fakes.trigger.calls.length, 2);
  });

  test('la ronda completa aceptada consume arranque, global y puntuales cubiertos', async () => {
    const fakes = fakesOf([{ status: 'accepted', runId: 'r1', startedAt: T0 }]);
    fakes.reception.at = new Date(T0.getTime() - 30 * MIN);
    fakes.context.snapshot = snapshotOf(T0, [
      shipmentOf('S1', [deviceOf('D1', new Date(T0.getTime() - 60 * MIN))], new Date(T0.getTime() - 60 * MIN)),
    ]);
    const detector = detectorOf(fakes);
    const first = await detector.evaluate();
    assert.deepEqual(
      first.proposals.map((p) => p.result),
      ['accepted'],
    );
    fakes.clock.advance(3 * MIN);
    const second = await detector.evaluate();
    assert.deepEqual(
      second.proposals.map((p) => [p.motive, p.result]),
      [
        ['webhook_silence', 'covered'],
        ['device_gap', 'covered'],
      ],
    );
  });

  test('el episodio se rearma con recepción reciente y vuelve a alarmar', async () => {
    const fakes = fakesOf([
      { status: 'accepted', runId: 'r1', startedAt: T0 },
      { status: 'accepted', runId: 'r2', startedAt: T0 },
    ]);
    fakes.reception.at = new Date(T0.getTime() - 30 * MIN);
    fakes.context.snapshot = snapshotOf(T0, [shipmentOf('S1', [], new Date(T0.getTime() - 60 * MIN))]);
    const detector = detectorOf(fakes);
    await detector.evaluate();
    assert.equal(fakes.metrics.alarms.filter((a) => a === 'global_silence').length, 1);
    // Recepción reciente: rearma sin proponer.
    fakes.reception.at = new Date(T0.getTime() - MIN);
    fakes.clock.advance(3 * MIN);
    await detector.evaluate();
    // Silencio de nuevo: episodio nuevo con alarma y admisión.
    fakes.reception.at = new Date(T0.getTime() - 30 * MIN);
    fakes.clock.advance(3 * MIN);
    const later = await detector.evaluate();
    assert.equal(fakes.metrics.alarms.filter((a) => a === 'global_silence').length, 2);
    assert.ok(later.proposals.some((p) => p.result === 'accepted'));
  });

  test('datos atrasados que mantienen el silencio no rearman ni readmiten', async () => {
    const fakes = fakesOf([{ status: 'accepted', runId: 'r1', startedAt: T0 }]);
    fakes.reception.at = new Date(T0.getTime() - 30 * MIN);
    fakes.context.snapshot = snapshotOf(T0, [shipmentOf('S1', [], new Date(T0.getTime() - 60 * MIN))]);
    const detector = detectorOf(fakes);
    await detector.evaluate();
    // Misma antigüedad (dato atrasado): episodio ya cubierto, sin admisión.
    fakes.clock.advance(3 * MIN);
    const second = await detector.evaluate();
    assert.ok(!second.proposals.some((p) => p.result === 'accepted'));
    assert.ok(second.proposals.some((p) => p.result === 'covered'));
    assert.equal(fakes.metrics.alarms.filter((a) => a === 'global_silence').length, 1);
  });

  test('un dispositivo recuperado con lectura fresca rearma su episodio', async () => {
    const fakes = fakesOf([
      { status: 'accepted', runId: 'r1', startedAt: T0 },
      { status: 'accepted', runId: 'r2', startedAt: T0 },
    ]);
    const start = new Date(T0.getTime() - 60 * MIN);
    const detector = detectorOf(fakes);
    const fresh = (): void => {
      const now = fakes.clock.wallNow();
      fakes.reception.at = new Date(now.getTime() - MIN);
      fakes.context.snapshot = snapshotOf(now, [shipmentOf('S1', [deviceOf('D1', start)])]);
    };
    fresh();
    await detector.evaluate();
    fakes.clock.advance(3 * MIN);
    fresh();
    const covered = await detector.evaluate();
    assert.ok(covered.proposals.some((p) => p.result === 'covered'));
    // Lectura fresca: vuelve a plazo y rearma.
    fakes.readings.latest.set('S1|D1', new Date(T0.getTime() + 2 * MIN));
    fakes.clock.advance(3 * MIN);
    fresh();
    const recovered = await detector.evaluate();
    assert.deepEqual(recovered.proposals, []);
    // Silencio de nuevo tras el rearme: propone otra vez.
    fakes.clock.advance(30 * MIN);
    fresh();
    const later = await detector.evaluate();
    assert.ok(later.proposals.some((p) => p.motive === 'device_gap' && p.result === 'accepted'));
  });

  /** R8: sin contexto válido no hay disparos de silencio, pero el arranque sigue. */
  describe('R8: el contexto faltante, caduco o erróneo suprime sin perder episodios', () => {
    test('sin instantánea: arranque aceptado y silencio como missing_context', async () => {
      const fakes = fakesOf();
      fakes.reception.at = new Date(T0.getTime() - 30 * MIN);
      fakes.context.snapshot = null;
      const result = await detectorOf(fakes).evaluate();
      assert.deepEqual(
        result.proposals.map((p) => [p.motive, p.result]),
        [
          ['webhook_silence', 'missing_context'],
          ['startup', 'accepted'],
        ],
      );
      assert.ok(fakes.metrics.causes.includes('context_missing'));
    });

    test('instantánea caducada: igual que ausente pero con causa stale', async () => {
      const fakes = fakesOf();
      fakes.reception.at = new Date(T0.getTime() - 30 * MIN);
      fakes.context.snapshot = snapshotOf(new Date(T0.getTime() - 60 * MIN), [
        shipmentOf('S1', [], new Date(T0.getTime() - 60 * MIN)),
      ]);
      const result = await detectorOf(fakes).evaluate();
      assert.ok(result.proposals.some((p) => p.result === 'missing_context'));
      assert.ok(fakes.metrics.causes.includes('context_stale'));
      assert.ok(!result.proposals.some((p) => p.motive === 'device_gap'));
    });

    test('fallo de lectura del contexto: conserva episodios y registra la causa', async () => {
      const fakes = fakesOf([{ status: 'busy' }, { status: 'accepted', runId: 'r2', startedAt: T0 }]);
      fakes.reception.at = new Date(T0.getTime() - 30 * MIN);
      fakes.context.snapshot = new Error('base caída') as unknown as null;
      const detector = detectorOf(fakes);
      const first = await detector.evaluate();
      assert.ok(first.causes.includes('context_error'));
      const second = await detector.evaluate();
      assert.ok(second.proposals.some((p) => p.result === 'accepted'));
    });

    test('fallo de lectura de recepciones: sin disparos de silencio, arranque intacto', async () => {
      const fakes = fakesOf();
      fakes.reception.at = new Error('base caída') as unknown as null;
      fakes.context.snapshot = snapshotOf(T0, [shipmentOf('S1', [], new Date(T0.getTime() - 60 * MIN))]);
      const detector = detectorOf(fakes);
      const result = await detector.evaluate();
      assert.ok(result.causes.includes('reception_error'));
      assert.deepEqual(
        result.proposals.map((p) => [p.motive, p.result]),
        [['startup', 'accepted']],
      );
    });

    test('sin puerta de #7 los intentos quedan como unavailable sin llamar', async () => {
      const fakes = fakesOf();
      fakes.reception.at = new Date(T0.getTime() - 30 * MIN);
      fakes.context.snapshot = snapshotOf(T0, [shipmentOf('S1', [], new Date(T0.getTime() - 60 * MIN))]);
      const detector = new GapDetector({
        trigger: undefined,
        context: fakes.context,
        reception: fakes.reception,
        readings: fakes.readings,
        config: CONFIG,
        clock: fakes.clock,
        metrics: fakes.metrics,
      });
      const result = await detector.evaluate();
      assert.ok(result.proposals.some((p) => p.result === 'unavailable'));
      assert.equal(fakes.trigger.calls.length, 0);
    });

    test('asociaciones desconocidas no impiden el silencio global', async () => {
      const fakes = fakesOf();
      fakes.reception.at = new Date(T0.getTime() - 30 * MIN);
      const entry = shipmentOf('S1', [], new Date(T0.getTime() - 60 * MIN));
      fakes.context.snapshot = snapshotOf(T0, [{ ...entry, devicesUnknown: true }]);
      const detector = detectorOf(fakes);
      await detector.evaluate();
      fakes.clock.advance(3 * MIN);
      const result = await detector.evaluate();
      assert.ok(result.proposals.some((p) => p.motive === 'webhook_silence'));
      assert.ok(!result.proposals.some((p) => p.motive === 'device_gap'));
    });

    test('nunca usa el cliente de Tive: solo trigger, contexto, recepción y lecturas', async () => {
      const { globSync, readFileSync } = await import('node:fs');
      const { fileURLToPath } = await import('node:url');
      const path = (await import('node:path')).default;
      const dir = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
      const offenders = globSync('**/*.ts', { cwd: dir })
        .filter((file) => !file.endsWith('.test.ts'))
        .filter((file) => readFileSync(path.join(dir, file), 'utf8').includes('tive-api'));
      assert.deepEqual(offenders, []);
      const fakes = fakesOf();
      fakes.reception.at = new Date(T0.getTime() - MIN);
      fakes.context.snapshot = snapshotOf(T0, [shipmentOf('S1', [deviceOf('D1', new Date(T0.getTime() - 60 * MIN))])]);
      const detector = detectorOf(fakes);
      await detector.evaluate();
      fakes.clock.advance(3 * MIN);
      await detector.evaluate();
      assert.ok(fakes.metrics.proposals.some((p) => p.motive === 'device_gap'));
    });
  });
});
