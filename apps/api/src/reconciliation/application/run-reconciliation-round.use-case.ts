import type { IncidentLifecycle } from '@/incidents/domain/incident-lifecycle.ts';
import type { AlertStore } from '@/processing/domain/alert-store.ts';
import type { ReadingStore } from '@/processing/domain/reading-store.ts';
import type { TiveApiClient } from '@/tive-api/domain/tive-api-client.ts';
import type { Shipment } from '@/tive-api/domain/tive-types.ts';
import { TiveApiError, TiveAuthError, TiveRateLimitError } from '@/tive-api/domain/tive-errors.ts';
import type {
  ActiveShipmentContextStore,
  CheckpointStore,
  ReconciliationRoundInput,
  ReconciliationStatusStore,
} from '@/reconciliation/domain/reconciliation-ports.ts';
import type {
  ActiveShipmentEntry,
  ActiveShipmentSnapshot,
  ReconciliationErrorItem,
  ReconciliationRoundResult,
  ShipmentCheckpointState,
} from '@/reconciliation/domain/reconciliation-types.ts';
import { isParkedEligible } from '@/reconciliation/domain/shipment-checkpoint.ts';
import {
  mapShipmentAlert,
  mapTrackerReading,
  shipmentQueryId,
} from '@/reconciliation/domain/reconciliation-rest-mapper.ts';

export interface RunReconciliationRoundDeps {
  readonly tive: TiveApiClient;
  readonly checkpoints: CheckpointStore;
  readonly status: ReconciliationStatusStore;
  readonly context: ActiveShipmentContextStore;
  readonly readings: ReadingStore;
  readonly alerts: AlertStore;
  readonly lifecycle: IncidentLifecycle;
  readonly accountId: string;
  readonly overlapMinutes: number;
  readonly initialLookbackHours: number;
  readonly maxShipmentFailures: number;
  readonly parkedRetryMinutes: number;
}

/** Clasifica un fallo de Tive en códigos estables (nunca mensajes: R9). */
export function classifyTiveFailure(error: unknown): ReconciliationErrorItem['code'] {
  if (error instanceof TiveAuthError) return 'tive_unavailable';
  if (error instanceof TiveRateLimitError) return 'tive_unavailable';
  if (error instanceof TiveApiError) {
    if (error.status !== undefined && error.status >= 400 && error.status < 500) return 'tive_rejected';
    return 'tive_unavailable';
  }
  return 'unexpected';
}

/**
 * Ronda de conciliación (R2–R5, R10): lista activos, refresca la instantánea
 * para #8, recupera mediciones y alertas por envío con ventana
 * `(checkpoint − solape)`, ejecuta la consulta final de completados con
 * checkpoint previo y avanza cada checkpoint sano aunque otros fallen.
 * Siempre persiste el resumen (`saveLastRun`) cuando la ronda fue admitida.
 */
export class RunReconciliationRound {
  private readonly tive: TiveApiClient;
  private readonly checkpoints: CheckpointStore;
  private readonly status: ReconciliationStatusStore;
  private readonly context: ActiveShipmentContextStore;
  private readonly readings: ReadingStore;
  private readonly alerts: AlertStore;
  private readonly lifecycle: IncidentLifecycle;
  private readonly accountId: string;
  private readonly overlapMinutes: number;
  private readonly initialLookbackHours: number;
  private readonly maxShipmentFailures: number;
  private readonly parkedRetryMinutes: number;

  constructor(deps: RunReconciliationRoundDeps) {
    this.tive = deps.tive;
    this.checkpoints = deps.checkpoints;
    this.status = deps.status;
    this.context = deps.context;
    this.readings = deps.readings;
    this.alerts = deps.alerts;
    this.lifecycle = deps.lifecycle;
    this.accountId = deps.accountId;
    this.overlapMinutes = deps.overlapMinutes;
    this.initialLookbackHours = deps.initialLookbackHours;
    this.maxShipmentFailures = deps.maxShipmentFailures;
    this.parkedRetryMinutes = deps.parkedRetryMinutes;
  }

  async execute(input: ReconciliationRoundInput): Promise<ReconciliationRoundResult> {
    const errors: ReconciliationErrorItem[] = [];
    const discrepancies: string[] = [];
    let shipmentsProcessed = 0;
    let shipmentsFailed = 0;
    let readingsRecovered = 0;
    let alertsRecovered = 0;
    let incidentsAffected = 0;

    let active: Shipment[];
    try {
      active = await this.tive.listShipments({ states: ['Active'] });
    } catch (error) {
      return this.finish(input, {
        status: 'failed',
        shipmentsProcessed: 0,
        shipmentsFailed: 0,
        readingsRecovered: 0,
        alertsRecovered: 0,
        incidentsAffected: 0,
        parkedShipments: [],
        errors: [{ shipmentId: '', code: classifyTiveFailure(error) }],
        discrepancies: [],
      });
    }

    const previous = await this.context.loadSnapshot();
    const snapshot = await this.buildSnapshot(active, previous, input.now);
    await this.context.saveSnapshot(snapshot);

    const states = new Map<string, ShipmentCheckpointState>();
    for (const state of await this.checkpoints.listShipmentStates()) {
      states.set(state.shipmentId, state);
    }
    const activeIds = new Map<string, Shipment>();
    for (const shipment of active) {
      const id = shipmentQueryId(shipment);
      if (id !== null && !activeIds.has(id)) activeIds.set(id, shipment);
    }

    const finalIds = await this.planFinalQueries(input, activeIds, states, errors);

    const candidates: string[] =
      input.scope.kind === 'shipment' ? [input.scope.shipmentId] : [...activeIds.keys(), ...finalIds];
    const seen = new Set<string>();
    for (const shipmentId of candidates) {
      if (seen.has(shipmentId)) continue;
      seen.add(shipmentId);
      const state = states.get(shipmentId) ?? null;
      if (state?.closed === true) continue;
      if (state !== null && !isParkedEligible(state, input.scope, input.reason, input.now, this.parkedRetryMinutes)) {
        continue;
      }
      const recovered = await this.recoverShipment(
        input,
        shipmentId,
        state,
        finalIds.includes(shipmentId),
        discrepancies,
      );
      if (recovered.ok) {
        readingsRecovered += recovered.readings;
        alertsRecovered += recovered.alerts;
        incidentsAffected += recovered.incidents;
        shipmentsProcessed += 1;
      } else {
        shipmentsFailed += 1;
        errors.push({ shipmentId, code: recovered.code });
      }
    }

    const parkedShipments = (await this.checkpoints.listShipmentStates())
      .filter((state) => state.parked)
      .map((state) => state.shipmentId)
      .sort();
    const status = errors.length === 0 ? 'ok' : shipmentsProcessed > 0 ? 'partial' : 'failed';
    return this.finish(input, {
      status,
      shipmentsProcessed,
      shipmentsFailed,
      readingsRecovered,
      alertsRecovered,
      incidentsAffected,
      parkedShipments,
      errors,
      discrepancies,
    });
  }

  private async finish(
    input: ReconciliationRoundInput,
    summary: Omit<ReconciliationRoundResult, 'runId' | 'reason' | 'startedAt' | 'finishedAt' | 'kind'>,
  ): Promise<ReconciliationRoundResult> {
    const result: ReconciliationRoundResult = {
      ...summary,
      runId: input.runId,
      reason: input.reason,
      startedAt: input.startedAt,
      finishedAt: input.now,
    };
    await this.status.saveLastRun({ kind: 'last_run', ...result });
    return result;
  }

  private async planFinalQueries(
    input: ReconciliationRoundInput,
    activeIds: Map<string, Shipment>,
    states: Map<string, ShipmentCheckpointState>,
    errors: ReconciliationErrorItem[],
  ): Promise<string[]> {
    if (input.scope.kind === 'shipment') return [];
    const cursors = [...states.values()].map((state) => state.cursorAt.getTime());
    const start =
      cursors.length === 0
        ? new Date(input.startedAt.getTime() - this.initialLookbackHours * 3_600_000)
        : new Date(Math.min(...cursors));
    let completed: Shipment[];
    try {
      completed = await this.tive.listShipments({ states: ['Completed'], start });
    } catch (error) {
      errors.push({ shipmentId: '', code: classifyTiveFailure(error) });
      return [];
    }
    const finals: string[] = [];
    for (const shipment of completed) {
      const id = shipmentQueryId(shipment);
      if (id === null || activeIds.has(id)) continue;
      const state = states.get(id);
      if (state === undefined || state.closed) continue;
      finals.push(id);
    }
    return finals;
  }

  private async recoverShipment(
    input: ReconciliationRoundInput,
    shipmentId: string,
    state: ShipmentCheckpointState | null,
    isFinal: boolean,
    discrepancies: string[],
  ): Promise<
    | { ok: true; readings: number; alerts: number; incidents: number }
    | { ok: false; code: ReconciliationErrorItem['code'] }
  > {
    const from =
      state === null
        ? new Date(input.startedAt.getTime() - this.initialLookbackHours * 3_600_000)
        : new Date(state.cursorAt.getTime() - this.overlapMinutes * 60_000);
    const window = isFinal ? { start: from, end: input.now } : { start: from };
    try {
      const [points, alerts] = await Promise.all([
        this.tive.getShipmentTrackerData(shipmentId, window),
        this.tive.getShipmentAlerts(shipmentId, window),
      ]);
      let readings = 0;
      let recovered = 0;
      const affected = new Set<string>();
      for (const point of points) {
        const reading = mapTrackerReading(point, shipmentId);
        if (reading === null) {
          discrepancies.push(`reading:${shipmentId}:sin-identidad`);
          continue;
        }
        try {
          if ((await this.readings.upsert(reading)) === 'inserted') readings += 1;
        } catch {
          return { ok: false, code: 'store_failed' };
        }
      }
      for (const alert of alerts) {
        const normalized = mapShipmentAlert(alert, shipmentId, input.startedAt);
        if (normalized === null) {
          discrepancies.push(`alert:${shipmentId}:sin-alert-id`);
          continue;
        }
        try {
          if ((await this.alerts.upsert(normalized)) !== 'inserted') continue;
        } catch {
          return { ok: false, code: 'store_failed' };
        }
        recovered += 1;
        affected.add(normalized.alertId);
        try {
          if (normalized.isClosed) {
            await this.lifecycle.closeFromAlert({
              alertId: normalized.alertId,
              deviceId: normalized.deviceId,
              shipmentId: normalized.shipmentId,
              occurredAt: normalized.occurredAt ?? input.startedAt,
              source: 'api',
            });
          } else {
            await this.lifecycle.openFromAlert({
              alertId: normalized.alertId,
              deviceId: normalized.deviceId,
              shipmentId: normalized.shipmentId,
              occurredAt: normalized.occurredAt ?? input.startedAt,
              source: 'api',
            });
          }
        } catch {
          return { ok: false, code: 'store_failed' };
        }
      }
      try {
        await this.checkpoints.saveShipmentSuccess(shipmentId, input.startedAt);
        if (isFinal) await this.checkpoints.markShipmentClosed(shipmentId);
      } catch {
        return { ok: false, code: 'store_failed' };
      }
      return { ok: true, readings, alerts: recovered, incidents: affected.size };
    } catch (error) {
      try {
        await this.checkpoints.saveShipmentFailure(shipmentId, input.now, this.maxShipmentFailures);
      } catch {
        return { ok: false, code: 'store_failed' };
      }
      return { ok: false, code: classifyTiveFailure(error) };
    }
  }

  private async buildSnapshot(
    active: Shipment[],
    previous: ActiveShipmentSnapshot | null,
    now: Date,
  ): Promise<ActiveShipmentSnapshot> {
    const previousSince = new Map<string, Date>();
    for (const entry of previous?.shipments ?? []) {
      for (const device of entry.devices) {
        previousSince.set(`${entry.shipmentId}|${device.deviceId}`, device.activeSince);
      }
    }
    const intervals = new Map<string, number | null>();
    const shipments: ActiveShipmentEntry[] = [];
    for (const shipment of active) {
      const shipmentId = shipmentQueryId(shipment);
      if (shipmentId === null) continue;
      let deviceIds = shipment.deviceIds;
      if (deviceIds === undefined) {
        try {
          deviceIds = (await this.tive.getShipment(shipmentId)).deviceIds;
        } catch {
          deviceIds = undefined;
        }
      }
      if (deviceIds === undefined) {
        shipments.push({
          shipmentId,
          publicShipmentId: shipment.publicShipmentId ?? null,
          startedAt: null,
          devices: [],
          devicesUnknown: true,
        });
        continue;
      }
      const devices = [];
      for (const deviceId of deviceIds) {
        let interval = intervals.get(deviceId);
        if (interval === undefined) {
          try {
            const raw = (await this.tive.getDevice(deviceId)).transmissionIntervalMinutes;
            interval = typeof raw === 'number' && Number.isFinite(raw) && raw > 0 ? raw : null;
          } catch {
            interval = null;
          }
          intervals.set(deviceId, interval);
        }
        devices.push({
          deviceId,
          activeSince: previousSince.get(`${shipmentId}|${deviceId}`) ?? now,
          transmissionIntervalMinutes: interval,
        });
      }
      shipments.push({
        shipmentId,
        publicShipmentId: shipment.publicShipmentId ?? null,
        startedAt: null,
        devices,
        devicesUnknown: false,
      });
    }
    return { accountId: this.accountId, observedAt: now, shipments };
  }
}
