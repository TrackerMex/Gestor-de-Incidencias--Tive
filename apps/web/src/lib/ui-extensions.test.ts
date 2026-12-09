import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { IncidentDetail, IncidentSummary, Telemetry } from './types.ts';
import { criticalOpen, loadOpenIncidents, loadLocations, loadTicker, roomClock, wallKpis } from './room-data.ts';
import { RefreshQueue } from './refresh-queue.ts';
import {
  canAttend,
  guardHref,
  guardTab,
  guardHistoryChange,
  guardHistorySearch,
  guardPublicFilters,
} from './mobile-guard.ts';
import { canResolve, CloseDraft, resolutionError, resolveFocus } from './guided-close.ts';

function incident(id: string, changes: Partial<IncidentSummary> = {}): IncidentSummary {
  return {
    id,
    status: 'open',
    openedAt: '2026-12-08T05:59:30Z',
    closedAt: null,
    alertType: 'Temperatura',
    deviceId: 'equipo-fixture',
    shipmentId: null,
    alertId: null,
    severity: 'critica',
    protocolSteps: [],
    responseTargetMinutes: null,
    catalogPending: false,
    simulation: false,
    ...changes,
  };
}

test('R2 R3: el reloj cruza la medianoche de México; KPIs en orden, con ceros y duración', () => {
  const before = Date.parse('2026-12-08T05:59:59Z');
  assert.equal(roomClock(before).time, '23:59:59');
  assert.match(roomClock(before).date, /lunes.*7/);
  assert.equal(roomClock(before + 1000).time, '00:00:00');
  assert.match(roomClock(before + 1000).date, /martes.*8/);
  const kpis = {
    criticalUnattendedCount: 0,
    openCount: 8,
    relevantCount: 2,
    oldestUnattended: null,
    resolvedInShiftCount: 0,
    criticalCount: 3,
    ordinaryCount: 3,
  };
  assert.deepEqual(
    wallKpis(kpis, before).map((kpi) => kpi.value),
    ['0', '8', '2', '—', '0'],
  );
  const oldest = {
    id: 'fixture',
    openedAt: '2026-12-08T05:58:30Z',
    elapsedMinutes: 1,
    targetMinutes: 5,
    overTarget: false,
  };
  assert.equal(wallKpis({ ...kpis, oldestUnattended: oldest }, before + 1000)[3]?.value, '01:30');
});

test('R4 R11: paginar ambos estados abiertos y conservar coordenadas exactas pese a un fallo individual', async () => {
  const closedCondition = incident('first', { closedAt: '2026-12-08T06:00:00Z' });
  const read = async (params: URLSearchParams) =>
    params.get('status') === 'in_progress'
      ? { items: [incident('working', { status: 'in_progress' })], nextCursor: null }
      : params.has('cursor')
        ? { items: [closedCondition, incident('other', { severity: 'ordinaria' })], nextCursor: null }
        : { items: [closedCondition, incident('resolved', { status: 'resolved' })], nextCursor: 'page-2' };
  const signal = new AbortController().signal;
  const open = await loadOpenIncidents(read, new URLSearchParams({ status: 'resolved' }), signal);
  assert.deepEqual(
    criticalOpen(open).map((item) => item.id),
    ['first', 'working'],
  );
  const locations = await loadLocations(
    open,
    async (id): Promise<Telemetry> => {
      if (id === 'working') throw new Error('fixture');
      return {
        from: '',
        to: '',
        points: [],
        truncated: false,
        location:
          id === 'first'
            ? { latitude: 19.123456, longitude: -99.123457, entryTime: '2026-12-08T06:00:00Z', address: null }
            : null,
      };
    },
    signal,
  );
  assert.equal(locations.find(({ incident }) => incident.id === 'first')?.location?.latitude, 19.123456);
  assert.equal(locations.find(({ incident }) => incident.id === 'working')?.failed, true);
  assert.equal(locations.find(({ incident }) => incident.id === 'other')?.location, null);
});

test('R5: cinta pública de fases, simulaciones y respaldo de alta, con orden, deduplicación y límite', async () => {
  const real = incident('real');
  const simulation = incident('sim', { simulation: true, openedAt: '2026-12-08T06:00:30Z' });
  const seen: string[] = [];
  const closed = { isClosed: true, occurredAt: '2026-12-08T06:01:00Z', alertType: 'Temperatura' };
  const entries = await loadTicker(
    async (params) => {
      assert.equal(params.get('limit'), '12');
      return { items: params.get('view') === 'simulations' ? [simulation] : [real], nextCursor: null };
    },
    async (id): Promise<IncidentDetail> => {
      seen.push(id);
      return id === 'sim'
        ? { ...simulation, alerts: [{ ...closed, occurredAt: null }] }
        : { ...real, alerts: [closed, closed, { ...closed, isClosed: false, occurredAt: null }] };
    },
    new AbortController().signal,
  );
  assert.deepEqual(seen.sort(), ['real', 'sim']);
  assert.deepEqual(
    entries.map(({ kind, simulation }) => [kind, simulation]),
    [
      ['closed', false],
      ['opened', true],
      ['opened', false],
    ],
  );
  assert.equal(entries[0]?.time, '00:01:00');
  assert.ok(entries.every((entry) => !Object.hasOwn(entry, 'operator')));
});

test('R6: concentrar señales en una relectura y cancelar respuestas al salir', async () => {
  const first = Promise.withResolvers<number>();
  const second = Promise.withResolvers<number>();
  const values: number[] = [];
  const queue = new RefreshQueue<number>(
    (value) => {
      values.push(value);
    },
    () => assert.fail('error'),
  );
  const load = (signal: AbortSignal) => {
    assert.equal(signal.aborted, false);
    return first.promise;
  };
  queue.refresh(load);
  queue.refresh(() => assert.fail('lectura vieja'));
  queue.refresh(() => second.promise);
  first.resolve(1);
  await new Promise<void>((resolve) => setImmediate(resolve));
  assert.deepEqual(values, [1]);
  queue.dispose();
  second.resolve(2);
  await new Promise<void>((resolve) => setImmediate(resolve));
  assert.deepEqual(values, [1]);
});

test('R7 R8 R13: permisos, elección inicial, notas recortadas y cada paso marcado o pendiente', () => {
  assert.equal(canResolve(null, 'open'), false);
  assert.equal(canResolve('admin', 'resolved'), false);
  assert.equal(canResolve('monitorista', 'open'), true);
  assert.equal(canResolve('admin', 'in_progress'), true);
  assert.equal(canAttend(null, 'open'), false);
  assert.equal(canAttend('admin', 'in_progress'), false);
  assert.equal(canAttend('monitorista', 'open'), true);
  const draft = new CloseDraft(() => 'key');
  assert.equal(draft.result, 'resolved_with_contact');
  assert.deepEqual(draft.prepare('open', 2), { error: 'notes' });
  draft.result = 'false_alarm';
  draft.notes = '  Revisado  ';
  draft.marked = [true, false];
  assert.deepEqual(draft.prepare('open', 2), {
    request: {
      expectedStatus: 'open',
      outcome: 'false_alarm',
      closingNotes: 'Revisado',
      idempotencyKey: 'key',
      protocol: {
        steps: [
          { id: 'step-0', checked: true },
          { id: 'step-1', checked: false },
        ],
      },
    },
  });
});

test('R9: reintento idéntico conserva la clave, cambio de estado o contenido obtiene otra', () => {
  let counter = 0;
  const draft = new CloseDraft(() => String(++counter));
  draft.notes = 'Revisado';
  assert.equal(draft.prepare('open', 0).request?.idempotencyKey, '1');
  assert.equal(draft.prepare('open', 0).request?.idempotencyKey, '1');
  assert.equal(draft.prepare('in_progress', 0).request?.idempotencyKey, '2');
  draft.notes = 'Otra nota';
  assert.equal(draft.prepare('in_progress', 0).request?.idempotencyKey, '3');
  draft.finish();
  assert.equal(draft.prepare('in_progress', 0).request?.idempotencyKey, '4');
  assert.match(resolutionError(409), /cambió/);
  assert.match(resolutionError(403), /permiso/);
});

test('R11 R12: navegación de Guardia conserva filtros y el Histórico abre en resueltas', () => {
  assert.equal(guardTab('/?guard=mapa'), 'mapa');
  assert.equal(guardTab('/?guard=otro'), 'alertas');
  const history = guardHref('/?guard=alertas&q=fixture', 'historico');
  assert.equal(history, '/?guard=historico&q=fixture&status=resolved');
  assert.equal(guardHistoryChange('/?q=fixture'), '/?q=fixture&guard=historico&status=');
  assert.equal(guardHistoryChange('/incidents/test'), '/incidents/test');
});

test('R10: al cerrar se prefiere el disparador visible y se usa un destino alterno si desapareció', () => {
  const trigger = {
    isConnected: true,
    getClientRects: () => ({ length: 1 }),
    matches: () => false,
  };
  const fallback = { ...trigger, matches: () => false };
  assert.equal(
    resolveFocus(trigger, () => fallback),
    trigger,
  );
  assert.equal(
    resolveFocus({ ...trigger, isConnected: false }, () => fallback),
    fallback,
  );
  assert.equal(
    resolveFocus({ ...trigger, matches: () => true }, () => fallback),
    fallback,
  );
  assert.equal(resolveFocus(null), null);
});

test('R12 R13: Histórico conserva el filtro elegido y evita Mías sin sesión', () => {
  const changed = '/?guard=alertas&status=in_progress&q=equipo';
  assert.match(guardHref(changed, 'historico'), /status=in_progress/);
  assert.match(guardHistorySearch('/?guard=historico&view=mine', false), /status=resolved/);
  assert.doesNotMatch(guardHistorySearch('/?guard=historico&view=mine', false), /mine/);
  assert.match(guardHistorySearch('/?guard=historico&view=mine', true), /view=mine/);
  const filters = guardPublicFilters('/?view=mine&fromDay=2026-02-30&toDay=2026-12-08&q=equipo');
  assert.equal(filters.has('view'), false);
  assert.equal(filters.has('from'), false);
  assert.equal(filters.get('to'), '2026-12-09T05:59:59.999Z');
});
