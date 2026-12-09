import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import type { IncidentLifecycle } from '@/incidents/domain/incident-lifecycle.ts';
import type { IncidentRecords } from '@/incidents/domain/incident-records.ts';
import { createIncidentLifecycle } from './manage-incident.use-case.ts';

interface StoredIncident {
  readonly alertId: string;
  id: string;
  status: string;
  openedAt: Date;
  closedAt: Date | null;
}

interface StoredEvent {
  incidentId: string;
  kind: 'opened' | 'closed';
  occurredAt: Date;
}

const fakeRecords = (): { records: IncidentRecords; incidents: StoredIncident[]; events: StoredEvent[] } => {
  const incidents: StoredIncident[] = [];
  const events: StoredEvent[] = [];
  let seq = 0;
  const records: IncidentRecords = {
    findByAlertId: (alertId: string) => Promise.resolve(incidents.find((i) => i.alertId === alertId) ?? null),
    create: (input) => {
      seq += 1;
      const created: StoredIncident = {
        id: `incident-${seq}`,
        status: 'open',
        openedAt: input.openedAt,
        closedAt: null,
        alertId: input.alertId,
      };
      incidents.push(created);
      return Promise.resolve(created.id);
    },
    hasEvent: (incidentId: string, kind: 'opened' | 'closed') =>
      Promise.resolve(events.some((e) => e.incidentId === incidentId && e.kind === kind)),
    addEvent: (input) => {
      events.push({ incidentId: input.incidentId, kind: input.kind, occurredAt: input.occurredAt });
      return Promise.resolve();
    },
    correctOpenedAt: (incidentId: string, openedAt: Date) => {
      const found = incidents.find((i) => i.id === incidentId);
      assert.ok(found !== undefined);
      found.openedAt = openedAt;
      return Promise.resolve();
    },
    setClosedAt: (incidentId: string, closedAt: Date) => {
      const found = incidents.find((i) => i.id === incidentId);
      assert.ok(found !== undefined);
      found.closedAt = closedAt;
      return Promise.resolve();
    },
  };
  return { records, incidents, events };
};

const openAlert = (occurredAt: string) => ({
  alertId: 'alert-1',
  deviceId: 'D-1',
  shipmentId: 'S-1',
  occurredAt: new Date(occurredAt),
  source: 'webhook',
});

const closedAlert = (occurredAt: string) => ({
  alertId: 'alert-1',
  deviceId: 'D-1',
  shipmentId: 'S-1',
  occurredAt: new Date(occurredAt),
  source: 'webhook',
});

describe('R6: abrir incidencia ante alerta nueva, sin reabrir ante tardías', () => {
  test('apertura crea incidencia open con opened_at y evento opened', async () => {
    const { records, incidents, events } = fakeRecords();
    const lifecycle: IncidentLifecycle = createIncidentLifecycle(records);
    await lifecycle.openFromAlert(openAlert('2026-12-01T10:00:00.000Z'));
    assert.equal(incidents.length, 1);
    assert.equal(incidents[0]?.status, 'open');
    assert.equal(incidents[0]?.openedAt.toISOString(), '2026-12-01T10:00:00.000Z');
    assert.deepEqual(
      events.map((e) => [e.kind, e.occurredAt.toISOString()]),
      [['opened', '2026-12-01T10:00:00.000Z']],
    );
  });

  test('reprocesar la apertura no duplica nada', async () => {
    const { records, incidents, events } = fakeRecords();
    const lifecycle: IncidentLifecycle = createIncidentLifecycle(records);
    await lifecycle.openFromAlert(openAlert('2026-12-01T10:00:00.000Z'));
    await lifecycle.openFromAlert(openAlert('2026-12-01T10:00:00.000Z'));
    assert.equal(incidents.length, 1);
    assert.equal(events.length, 1);
  });

  test('apertura tardía corrige opened_at al menor y añade opened solo si falta', async () => {
    const { records, incidents, events } = fakeRecords();
    const lifecycle: IncidentLifecycle = createIncidentLifecycle(records);
    await lifecycle.closeFromAlert(closedAlert('2026-12-01T12:00:00.000Z'));
    await lifecycle.openFromAlert(openAlert('2026-12-01T10:00:00.000Z'));
    assert.equal(incidents[0]?.openedAt.toISOString(), '2026-12-01T10:00:00.000Z');
    assert.deepEqual(
      events.map((e) => e.kind),
      ['closed', 'opened'],
    );
  });
});

describe('R7: cerrar fija closed_at sin resolver y sin limpiar tardíos', () => {
  test('cierre fija closed_at y añade evento closed manteniendo status open', async () => {
    const { records, incidents, events } = fakeRecords();
    const lifecycle: IncidentLifecycle = createIncidentLifecycle(records);
    await lifecycle.openFromAlert(openAlert('2026-12-01T10:00:00.000Z'));
    await lifecycle.closeFromAlert(closedAlert('2026-12-01T12:00:00.000Z'));
    assert.equal(incidents[0]?.status, 'open');
    assert.equal(incidents[0]?.closedAt?.toISOString(), '2026-12-01T12:00:00.000Z');
    assert.deepEqual(
      events.map((e) => [e.kind, e.occurredAt.toISOString()]),
      [
        ['opened', '2026-12-01T10:00:00.000Z'],
        ['closed', '2026-12-01T12:00:00.000Z'],
      ],
    );
  });

  test('cierre antes que apertura crea la incidencia y la deja cerrada', async () => {
    const { records, incidents, events } = fakeRecords();
    const lifecycle: IncidentLifecycle = createIncidentLifecycle(records);
    await lifecycle.closeFromAlert(closedAlert('2026-12-01T12:00:00.000Z'));
    assert.equal(incidents.length, 1);
    assert.equal(incidents[0]?.status, 'open');
    assert.equal(incidents[0]?.closedAt?.toISOString(), '2026-12-01T12:00:00.000Z');
    assert.deepEqual(
      events.map((e) => e.kind),
      ['closed'],
    );
  });

  test('apertura tardía tras cierre no limpia closed_at ni reabre', async () => {
    const { records, incidents, events } = fakeRecords();
    const lifecycle: IncidentLifecycle = createIncidentLifecycle(records);
    await lifecycle.closeFromAlert(closedAlert('2026-12-01T12:00:00.000Z'));
    await lifecycle.openFromAlert(openAlert('2026-12-01T10:00:00.000Z'));
    assert.equal(incidents[0]?.closedAt?.toISOString(), '2026-12-01T12:00:00.000Z');
    assert.equal(incidents.filter((i) => i.status !== 'open').length, 0);
    assert.ok(!events.some((e) => e.kind !== 'opened' && e.kind !== 'closed'));
  });

  test('reprocesar un cierre aplicado no añade nada', async () => {
    const { records, incidents, events } = fakeRecords();
    const lifecycle: IncidentLifecycle = createIncidentLifecycle(records);
    await lifecycle.openFromAlert(openAlert('2026-12-01T10:00:00.000Z'));
    await lifecycle.closeFromAlert(closedAlert('2026-12-01T12:00:00.000Z'));
    await lifecycle.closeFromAlert(closedAlert('2026-12-01T12:00:00.000Z'));
    assert.equal(incidents.length, 1);
    assert.equal(events.length, 2);
  });
});
