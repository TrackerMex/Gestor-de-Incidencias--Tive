import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import type { TiveApiClient } from '../../tive-api/domain/tive-api-client.ts';
import type {
  Device,
  Shipment,
  TiveAlert,
  TrackerDataPoint,
} from '../../tive-api/domain/tive-types.ts';
import type { NormalizedAlert, NormalizedReading } from '../../processing/domain/normalize.ts';
import type { AlertLifecycleIdentity, IncidentLifecycle } from '../../incidents/domain/incident-lifecycle.ts';
import type {
  CheckpointStore,
  ReconciliationStatusStore,
} from '../domain/reconciliation-ports.ts';
import type { ActiveShipmentSnapshot, ShipmentCheckpointState } from '../domain/reconciliation-types.ts';
import { RunReconciliationRound } from './run-reconciliation-round.use-case.ts';

const T0 = new Date('2026-12-08T00:00:00.000Z');

interface CannedTive {
  active?: Shipment[];
  completed?: Shipment[];
  tracker?: Record<string, TrackerDataPoint[] | Error>;
  alerts?: Record<string, TiveAlert[] | Error>;
  devices?: Record<string, Device | Error>;
  failActive?: Error;
  failCompleted?: Error;
  calls?: string[];
}

const fakeTive = (canned: CannedTive): TiveApiClient => {
  const calls = canned.calls ?? [];
  const boom = (): Promise<never> => Promise.reject(new Error('no usado en conciliación'));
  return {
    listAccounts: () => boom(),
    listShipments: (params) => {
      const states = [...(params?.states ?? [])].sort().join(',');
      calls.push(`listShipments:${states}`);
      if (states === 'Active' && canned.failActive !== undefined) return Promise.reject(canned.failActive);
      if (states === 'Completed' && canned.failCompleted !== undefined) return Promise.reject(canned.failCompleted);
      if (params?.shipmentIds !== undefined) {
        const wanted = new Set(params.shipmentIds);
        return Promise.resolve((canned.active ?? []).filter((s) => wanted.has(s.shipmentId ?? '') || wanted.has(s.publicShipmentId ?? '')));
      }
      return Promise.resolve(states === 'Completed' ? (canned.completed ?? []) : (canned.active ?? []));
    },
    getShipment: (id) => {
      calls.push(`getShipment:${id}`);
      const found = (canned.active ?? []).find((s) => (s.shipmentId ?? s.publicShipmentId) === id);
      return Promise.resolve(found ?? { shipmentId: id });
    },
    getShipmentStatus: () => boom(),
    getShipmentTrackerData: (id, params) => {
      calls.push(`tracker:${id}:${params?.start?.toISOString() ?? 'sin-inicio'}`);
      const data = canned.tracker?.[id];
      if (data instanceof Error) return Promise.reject(data);
      return Promise.resolve(data ?? []);
    },
    getShipmentAlerts: (id, params) => {
      calls.push(`alerts:${id}:${params?.start?.toISOString() ?? 'sin-inicio'}`);
      const data = canned.alerts?.[id];
      if (data instanceof Error) return Promise.reject(data);
      return Promise.resolve(data ?? []);
    },
    listDevices: () => boom(),
    getDevice: (id) => {
      calls.push(`getDevice:${id}`);
      const data = canned.devices?.[id];
      if (data instanceof Error) return Promise.reject(data);
      return Promise.resolve(data ?? { deviceId: id });
    },
    getDeviceStatus: () => boom(),
    getDeviceAlerts: () => boom(),
    updateAlertStatus: () => boom(),
  };
};

interface MemoryCheckpoint extends CheckpointStore {
  states: Map<string, ShipmentCheckpointState>;
}

const memoryCheckpoints = (initial: ShipmentCheckpointState[] = []): MemoryCheckpoint => {
  const states = new Map(initial.map((s) => [s.shipmentId, s]));
  return {
    states,
    getShipmentState: (id) => Promise.resolve(states.get(id) ?? null),
    listShipmentStates: () => Promise.resolve([...states.values()]),
    saveShipmentSuccess: (id, cursorAt) => {
      const prior = states.get(id);
      states.set(id, {
        shipmentId: id,
        cursorAt,
        consecutiveFailures: 0,
        parked: false,
        parkedAt: null,
        lastAttemptAt: cursorAt,
        closed: prior?.closed ?? false,
      });
      return Promise.resolve();
    },
    saveShipmentFailure: (id, attemptedAt, maxFailures) => {
      const prior = states.get(id);
      const failures = (prior?.consecutiveFailures ?? 0) + 1;
      const parked = failures >= maxFailures;
      const next: ShipmentCheckpointState = {
        shipmentId: id,
        cursorAt: prior?.cursorAt ?? attemptedAt,
        consecutiveFailures: failures,
        parked,
        parkedAt: parked ? (prior?.parkedAt ?? attemptedAt) : null,
        lastAttemptAt: attemptedAt,
        closed: prior?.closed ?? false,
      };
      states.set(id, next);
      return Promise.resolve(next);
    },
    markShipmentClosed: (id) => {
      const prior = states.get(id);
      if (prior !== undefined) states.set(id, { ...prior, closed: true });
      return Promise.resolve();
    },
  };
};

const memoryStatus = (): ReconciliationStatusStore & { saved: number } => {
  const store = {
    saved: 0,
    last: null as Parameters<ReconciliationStatusStore['saveLastRun']>[0] | null,
    getLastRun: () => Promise.resolve(store.last),
    saveLastRun: (run: Parameters<ReconciliationStatusStore['saveLastRun']>[0]) => {
      store.saved += 1;
      store.last = run;
      return Promise.resolve();
    },
  };
  return store;
};

const memoryContext = (): {
  saveSnapshot(s: ActiveShipmentSnapshot): Promise<void>;
  loadSnapshot(): Promise<ActiveShipmentSnapshot | null>;
  saved: ActiveShipmentSnapshot[];
} => {
  const saved: ActiveShipmentSnapshot[] = [];
  return {
    saved,
    saveSnapshot: (snapshot) => {
      saved.push(snapshot);
      return Promise.resolve();
    },
    loadSnapshot: () => Promise.resolve(saved[saved.length - 1] ?? null),
  };
};

const memoryReads = (): {
  upsert(r: NormalizedReading): Promise<'inserted' | 'duplicate'>;
  rows: NormalizedReading[];
} => {
  const rows: NormalizedReading[] = [];
  const seen = new Set<string>();
  return {
    rows,
    upsert: (reading) => {
      const key = `${reading.deviceId}|${reading.entryTime.toISOString()}`;
      if (seen.has(key)) return Promise.resolve('duplicate');
      seen.add(key);
      rows.push(reading);
      return Promise.resolve('inserted' as const);
    },
  };
};

const memoryAlerts = (): {
  upsert(a: NormalizedAlert): Promise<'inserted' | 'duplicate'>;
  rows: NormalizedAlert[];
} => {
  const rows: NormalizedAlert[] = [];
  const seen = new Set<string>();
  return {
    rows,
    upsert: (alert) => {
      const key = `${alert.alertId}|${alert.isClosed}`;
      if (seen.has(key)) return Promise.resolve('duplicate');
      seen.add(key);
      rows.push(alert);
      return Promise.resolve('inserted' as const);
    },
  };
};

const memoryLifecycle = (): IncidentLifecycle & { opened: AlertLifecycleIdentity[]; closed: AlertLifecycleIdentity[] } => {
  const opened: AlertLifecycleIdentity[] = [];
  const closed: AlertLifecycleIdentity[] = [];
  return {
    opened,
    closed,
    openFromAlert: (alert) => {
      opened.push(alert);
      return Promise.resolve();
    },
    closeFromAlert: (alert) => {
      closed.push(alert);
      return Promise.resolve();
    },
  };
};

const point = (deviceId: string, entryTime: string): TrackerDataPoint => ({
  deviceId,
  entryTime,
  temperatureCelsius: 21.5,
});

const restAlert = (alertId: string, deviceId: string, reasons: string[]): TiveAlert => ({
  alertId,
  deviceId,
  shipmentId: 'S1',
  type: 'TEMP_HIGH',
  dateTime: '2026-12-07T23:00:00Z',
  details: [{ type: 'TEMP_HIGH', reasons }],
});

const depsOf = (canned: CannedTive, checkpoints?: MemoryCheckpoint): {
  deps: ConstructorParameters<typeof RunReconciliationRound>[0];
  checkpoints: MemoryCheckpoint;
  status: ReturnType<typeof memoryStatus>;
  context: ReturnType<typeof memoryContext>;
  lifecycle: ReturnType<typeof memoryLifecycle>;
} => {
  const store = checkpoints ?? memoryCheckpoints();
  const status = memoryStatus();
  const context = memoryContext();
  const lifecycle = memoryLifecycle();
  return {
    deps: {
      tive: fakeTive(canned),
      checkpoints: store,
      status,
      context,
      readings: memoryReads(),
      alerts: memoryAlerts(),
      lifecycle,
      accountId: '7',
      overlapMinutes: 30,
      initialLookbackHours: 24,
      maxShipmentFailures: 5,
      parkedRetryMinutes: 60,
    },
    checkpoints: store,
    status,
    context,
    lifecycle,
  };
};

const roundInput = (scope: { kind: 'full' } | { kind: 'shipment'; shipmentId: string } = { kind: 'full' }) => ({
  scope,
  reason: 'scheduled' as const,
  runId: 'run-1',
  startedAt: T0,
  now: T0,
});

/** R2: la ronda lista activos (o el envío puntual) con ventana `(checkpoint − solape)`. */
describe('R2: recuperación de activos con ventana y alcance', () => {
  test('ronda completa sin checkpoints: ventana de 24 h y queryId shipmentId ?? publicShipmentId', async () => {
    const calls: string[] = [];
    const { deps } = depsOf({
      calls,
      active: [{ shipmentId: 'S1', deviceIds: ['D1'] }, { publicShipmentId: 'P2', deviceIds: [] }],
      tracker: { S1: [point('D1', '2026-12-07T23:30:00Z')], P2: [] },
      alerts: { S1: [], P2: [] },
      devices: { D1: { deviceId: 'D1', transmissionIntervalMinutes: 15 } },
    });
    const result = await new RunReconciliationRound(deps).execute(roundInput());
    assert.equal(result.status, 'ok');
    assert.equal(result.shipmentsProcessed, 2);
    assert.equal(result.readingsRecovered, 1);
    assert.ok(calls.includes('tracker:S1:2026-12-07T00:00:00.000Z'), calls.join(','));
    assert.ok(calls.includes('tracker:P2:2026-12-07T00:00:00.000Z'), calls.join(','));
    assert.ok(calls.includes('listShipments:Active'));
  });

  test('con checkpoint previo la ventana resta el solape de 30 min', async () => {
    const calls: string[] = [];
    const { deps } = depsOf(
      { calls, active: [{ shipmentId: 'S1', deviceIds: ['D1'] }], tracker: { S1: [] }, alerts: { S1: [] } },
      memoryCheckpoints([
        { shipmentId: 'S1', cursorAt: new Date('2026-12-07T20:00:00.000Z'), consecutiveFailures: 0, parked: false, parkedAt: null, lastAttemptAt: new Date('2026-12-07T20:00:00.000Z'), closed: false },
      ]),
    );
    await new RunReconciliationRound(deps).execute(roundInput());
    assert.ok(calls.includes('tracker:S1:2026-12-07T19:30:00.000Z'), calls.join(','));
  });

  test('ronda puntual solo recupera el envío pedido y solo avanza su checkpoint', async () => {
    const calls: string[] = [];
    const { deps, checkpoints } = depsOf({
      calls,
      active: [{ shipmentId: 'S1', deviceIds: ['D1'] }, { shipmentId: 'SX', deviceIds: ['DX'] }],
      tracker: { SX: [point('DX', '2026-12-07T23:00:00Z')] },
      alerts: { SX: [] },
    });
    const result = await new RunReconciliationRound(deps).execute(roundInput({ kind: 'shipment', shipmentId: 'SX' }));
    assert.equal(result.shipmentsProcessed, 1);
    assert.ok(!calls.some((c) => c.startsWith('tracker:S1:')), calls.join(','));
    assert.ok(calls.some((c) => c.startsWith('tracker:SX:')), calls.join(','));
    assert.equal(checkpoints.states.get('SX')?.consecutiveFailures, 0);
    assert.equal(checkpoints.states.has('S1'), false);
  });
});

/** R3: consulta final al completarse un envío con checkpoint previo. */
describe('R3: consulta final y cierre de envíos completados', () => {
  test('completado con checkpoint previo: consulta hasta ahora y se marca cerrado', async () => {
    const calls: string[] = [];
    const { deps, checkpoints } = depsOf(
      {
        calls,
        active: [{ shipmentId: 'SA', deviceIds: ['DA'] }],
        completed: [{ shipmentId: 'S9' }],
        tracker: { SA: [], S9: [point('D9', '2026-12-07T22:00:00Z')] },
        alerts: { SA: [], S9: [] },
      },
      memoryCheckpoints([
        { shipmentId: 'S9', cursorAt: new Date('2026-12-07T20:00:00.000Z'), consecutiveFailures: 0, parked: false, parkedAt: null, lastAttemptAt: new Date('2026-12-07T20:00:00.000Z'), closed: false },
      ]),
    );
    const result = await new RunReconciliationRound(deps).execute(roundInput());
    assert.equal(result.shipmentsProcessed, 2);
    assert.equal(result.readingsRecovered, 1);
    assert.equal(checkpoints.states.get('S9')?.closed, true);
  });

  test('completado sin checkpoint previo se ignora y no se marca nada', async () => {
    const calls: string[] = [];
    const { deps, checkpoints } = depsOf({
      calls,
      active: [],
      completed: [{ shipmentId: 'SZ' }],
      tracker: {},
      alerts: {},
    });
    const result = await new RunReconciliationRound(deps).execute(roundInput());
    assert.equal(result.shipmentsProcessed, 0);
    assert.ok(!calls.some((c) => c.startsWith('tracker:SZ:')), calls.join(','));
    assert.equal(checkpoints.states.has('SZ'), false);
  });
});

/** R5: avance por envío, fallos parciales y apartados con tope. */
describe('R5: conteo, checkpoint por envío y apartados', () => {
  test('un envío fallido conserva su cursor mientras los sanos avanzan a roundStartedAt', async () => {
    const failure = new Error('tive caído');
    const { deps, checkpoints } = depsOf({
      active: [{ shipmentId: 'S1', deviceIds: ['D1'] }, { shipmentId: 'S2', deviceIds: ['D2'] }],
      tracker: { S1: [point('D1', '2026-12-07T23:00:00Z')], S2: failure },
      alerts: { S1: [], S2: [] },
    });
    const result = await new RunReconciliationRound(deps).execute(roundInput());
    assert.equal(result.status, 'partial');
    assert.equal(result.shipmentsProcessed, 1);
    assert.equal(result.shipmentsFailed, 1);
    assert.deepEqual(result.errors, [{ shipmentId: 'S2', code: 'unexpected' }]);
    assert.deepEqual(checkpoints.states.get('S1')?.cursorAt, T0);
    assert.deepEqual(checkpoints.states.get('S2')?.consecutiveFailures, 1);
    assert.equal(checkpoints.states.get('S2')?.parked, false);
  });

  test('al alcanzar el tope el envío queda apartado y visible en el resumen', async () => {
    const failure = new Error('tive caído');
    const { deps, checkpoints } = depsOf(
      {
        active: [{ shipmentId: 'S2', deviceIds: ['D2'] }],
        tracker: { S2: failure },
        alerts: { S2: [] },
      },
      memoryCheckpoints([
        { shipmentId: 'S2', cursorAt: new Date('2026-12-07T20:00:00.000Z'), consecutiveFailures: 4, parked: false, parkedAt: null, lastAttemptAt: new Date('2026-12-07T20:00:00.000Z'), closed: false },
      ]),
    );
    const result = await new RunReconciliationRound(deps).execute(roundInput());
    assert.equal(result.status, 'failed');
    assert.deepEqual(result.parkedShipments, ['S2']);
    assert.equal(checkpoints.states.get('S2')?.parked, true);
  });

  test('apartado se omite en scheduled, se incluye en manual y en puntual exacto', async () => {
    const parked = {
      shipmentId: 'SP',
      cursorAt: new Date('2026-12-07T20:00:00.000Z'),
      consecutiveFailures: 5,
      parked: true,
      parkedAt: new Date('2026-12-07T21:00:00.000Z'),
      lastAttemptAt: new Date('2026-12-07T23:30:00.000Z'),
      closed: false,
    };
    const canned = (): CannedTive => ({
      active: [{ shipmentId: 'SP', deviceIds: ['DP'] }],
      tracker: { SP: [point('DP', '2026-12-07T23:00:00Z')] },
      alerts: { SP: [] },
    });
    const scheduled = depsOf(canned(), memoryCheckpoints([parked]));
    const scheduledResult = await new RunReconciliationRound(scheduled.deps).execute(roundInput());
    assert.equal(scheduledResult.shipmentsProcessed, 0);
    assert.deepEqual(scheduledResult.parkedShipments, ['SP']);

    const manual = depsOf(canned(), memoryCheckpoints([parked]));
    const manualResult = await new RunReconciliationRound(manual.deps).execute({ ...roundInput(), reason: 'manual' });
    assert.equal(manualResult.shipmentsProcessed, 1);
    assert.equal(manual.checkpoints.states.get('SP')?.parked, false);
    assert.equal(manual.checkpoints.states.get('SP')?.consecutiveFailures, 0);

    const puntual = depsOf(canned(), memoryCheckpoints([parked]));
    const puntualResult = await new RunReconciliationRound(puntual.deps).execute({
      ...roundInput({ kind: 'shipment', shipmentId: 'SP' }),
      reason: 'silence',
    });
    assert.equal(puntualResult.shipmentsProcessed, 1);
  });

  test('apartado se reintenta solo tras RECONCILIATION_PARKED_RETRY_MINUTES', async () => {
    const parked = {
      shipmentId: 'SP',
      cursorAt: new Date('2026-12-07T20:00:00.000Z'),
      consecutiveFailures: 5,
      parked: true,
      parkedAt: new Date('2026-12-07T23:30:00.000Z'),
      lastAttemptAt: new Date('2026-12-07T23:30:00.000Z'),
      closed: false,
    };
    const canned = (): CannedTive => ({
      active: [{ shipmentId: 'SP', deviceIds: ['DP'] }],
      tracker: { SP: [point('DP', '2026-12-07T23:45:00Z')] },
      alerts: { SP: [] },
    });
    const fresh = depsOf(canned(), memoryCheckpoints([parked]));
    const freshResult = await new RunReconciliationRound(fresh.deps).execute(roundInput());
    assert.equal(freshResult.shipmentsProcessed, 0);

    const aged = depsOf(canned(), memoryCheckpoints([{ ...parked, lastAttemptAt: new Date('2026-12-07T22:00:00.000Z') }]));
    const agedResult = await new RunReconciliationRound(aged.deps).execute(roundInput());
    assert.equal(agedResult.shipmentsProcessed, 1);
  });
});

/** R4 (unitario): normalización REST, `source = 'api'` e `is_closed` desde `reasons`. */
describe('R4: normalización y ciclo de vida desde datos REST', () => {
  test('lecturas y alertas se guardan con source api; Closed cierra sin tocar status', async () => {
    const { deps, lifecycle } = depsOf({
      active: [{ shipmentId: 'S1', deviceIds: ['D1'] }],
      tracker: { S1: [point('D1', '2026-12-07T23:30:00Z'), { deviceId: 'D1', entryTime: 'no-fecha' }] },
      alerts: { S1: [restAlert('A1', 'D1', ['Created']), restAlert('A2', 'D1', ['Closed'])] },
    });
    const result = await new RunReconciliationRound(deps).execute(roundInput());
    assert.equal(result.readingsRecovered, 1);
    assert.equal(result.alertsRecovered, 2);
    assert.equal(result.incidentsAffected, 2);
    assert.deepEqual(result.discrepancies, ['reading:S1:sin-identidad']);
    const readings = (deps.readings as ReturnType<typeof memoryReads>).rows;
    assert.ok(readings.every((r) => r.source === 'api'));
    assert.deepEqual(readings[0]?.entryTime, new Date('2026-12-07T23:30:00.000Z'));
    assert.equal(lifecycle.opened.length, 1);
    assert.equal(lifecycle.closed.length, 1);
    assert.equal(lifecycle.closed[0]?.alertId, 'A2');
    assert.equal(lifecycle.closed[0]?.source, 'api');
  });

  test('alerta sin alertId registra discrepancia y no toca el ciclo de vida', async () => {
    const { deps, lifecycle } = depsOf({
      active: [{ shipmentId: 'S1', deviceIds: ['D1'] }],
      tracker: { S1: [] },
      alerts: { S1: [{ deviceId: 'D1', dateTime: '2026-12-07T23:00:00Z', details: [{ reasons: ['Created'] }] }] },
    });
    const result = await new RunReconciliationRound(deps).execute(roundInput());
    assert.equal(result.alertsRecovered, 0);
    assert.equal(result.incidentsAffected, 0);
    assert.deepEqual(result.discrepancies, ['alert:S1:sin-alert-id']);
    assert.equal(lifecycle.opened.length, 0);
  });
});

/** R9: ni el resumen ni sus errores incluyen secretos aunque el fallo los mencione. */
describe('R9: el resumen de ronda usa códigos y nunca mensajes con secretos', () => {
  test('un fallo cuyo mensaje trae un secreto queda reducido a código', async () => {
    const secret = 'secreto-canario-R9-xyz';
    const { deps } = depsOf({
      active: [{ shipmentId: 'S1', deviceIds: ['D1'] }],
      tracker: { S1: new Error(`fallo con ${secret} dentro`) },
      alerts: { S1: [] },
    });
    const result = await new RunReconciliationRound(deps).execute(roundInput());
    assert.ok(!JSON.stringify(result).includes(secret));
    assert.deepEqual(result.errors, [{ shipmentId: 'S1', code: 'unexpected' }]);
  });

  test('auth y 4xx de Tive se codifican sin propagar el mensaje', async () => {
    const { TiveApiError, TiveAuthError } = await import('../../tive-api/domain/tive-errors.ts');
    const { deps } = depsOf({
      active: [{ shipmentId: 'S1', deviceIds: ['D1'] }],
      tracker: { S1: new TiveAuthError('auth x') },
      alerts: { S1: [] },
    });
    const authResult = await new RunReconciliationRound(deps).execute(roundInput());
    assert.deepEqual(authResult.errors, [{ shipmentId: 'S1', code: 'tive_unavailable' }]);

    const rejected = depsOf({
      active: [{ shipmentId: 'S1', deviceIds: ['D1'] }],
      tracker: { S1: new TiveApiError('rechazo 403', 403) },
      alerts: { S1: [] },
    });
    const rejectedResult = await new RunReconciliationRound(rejected.deps).execute(roundInput());
    assert.deepEqual(rejectedResult.errors, [{ shipmentId: 'S1', code: 'tive_rejected' }]);
  });
});
