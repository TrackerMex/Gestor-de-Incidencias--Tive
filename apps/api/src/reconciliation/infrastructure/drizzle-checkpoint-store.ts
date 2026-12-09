import { sql } from 'drizzle-orm';
import type { DbClient } from '@/db/client.ts';
import { syncCheckpoints } from '@/db/schema.ts';
import type { CheckpointStore, ReconciliationStatusStore } from '@/reconciliation/domain/reconciliation-ports.ts';
import type { ReconciliationLastRun, ShipmentCheckpointState } from '@/reconciliation/domain/reconciliation-types.ts';
import { nextFailureState, nextSuccessState } from '@/reconciliation/domain/shipment-checkpoint.ts';

const SHIPMENT_PREFIX = 'reconciliation:shipment:';
const LAST_RUN_KEY = 'reconciliation:last_run';

const shipmentKey = (shipmentId: string): string => `${SHIPMENT_PREFIX}${shipmentId}`;

interface StoredNote {
  readonly failures?: unknown;
  readonly parked?: unknown;
  readonly parkedAt?: unknown;
  readonly lastAttemptAt?: unknown;
  readonly closed?: unknown;
  readonly summary?: unknown;
}

const dateOrNull = (value: unknown): Date | null => {
  if (typeof value !== 'string') return null;
  const time = Date.parse(value);
  return Number.isNaN(time) ? null : new Date(time);
};

const readNote = (note: string | null): StoredNote => {
  if (note === null) return {};
  try {
    const parsed: unknown = JSON.parse(note);
    if (typeof parsed === 'object' && parsed !== null) return parsed as StoredNote;
  } catch {
    // Nota heredada no JSON: se trata como estado vacío.
  }
  return {};
};

const writeNote = (state: ShipmentCheckpointState): string =>
  JSON.stringify({
    v: 1,
    failures: state.consecutiveFailures,
    parked: state.parked,
    parkedAt: state.parkedAt?.toISOString() ?? null,
    lastAttemptAt: state.lastAttemptAt?.toISOString() ?? null,
    closed: state.closed,
  });

const toState = (shipmentId: string, cursorAt: Date, note: StoredNote): ShipmentCheckpointState => ({
  shipmentId,
  cursorAt,
  consecutiveFailures:
    typeof note.failures === 'number' && Number.isInteger(note.failures) && note.failures >= 0 ? note.failures : 0,
  parked: note.parked === true,
  parkedAt: dateOrNull(note.parkedAt),
  lastAttemptAt: dateOrNull(note.lastAttemptAt),
  closed: note.closed === true,
});

/**
 * Checkpoints por envío y resumen de última ronda sobre `sync_checkpoints`
 * (R5, R7): el estado operativo viaja en `note` como JSON versionado; el
 * cursor global no existe (cada envío avanza por su cuenta).
 */
export class DrizzleCheckpointStore implements CheckpointStore, ReconciliationStatusStore {
  private readonly db: DbClient;

  constructor(db: DbClient) {
    this.db = db;
  }

  async getShipmentState(shipmentId: string): Promise<ShipmentCheckpointState | null> {
    const rows = await this.db
      .select({ cursorAt: syncCheckpoints.cursorAt, note: syncCheckpoints.note })
      .from(syncCheckpoints)
      .where(sql`${syncCheckpoints.key} = ${shipmentKey(shipmentId)}`)
      .limit(1);
    const row = rows[0];
    if (row === undefined) return null;
    return toState(shipmentId, row.cursorAt, readNote(row.note));
  }

  async listShipmentStates(): Promise<readonly ShipmentCheckpointState[]> {
    const rows = await this.db
      .select({ key: syncCheckpoints.key, cursorAt: syncCheckpoints.cursorAt, note: syncCheckpoints.note })
      .from(syncCheckpoints);
    return rows
      .filter((row) => row.key.startsWith(SHIPMENT_PREFIX))
      .map((row) => toState(row.key.slice(SHIPMENT_PREFIX.length), row.cursorAt, readNote(row.note)));
  }

  async saveShipmentSuccess(shipmentId: string, cursorAt: Date): Promise<void> {
    const previous = await this.getShipmentState(shipmentId);
    const next = nextSuccessState(shipmentId, previous, cursorAt);
    await this.db
      .insert(syncCheckpoints)
      .values({ key: shipmentKey(shipmentId), cursorAt: next.cursorAt, note: writeNote(next) })
      .onConflictDoUpdate({
        target: syncCheckpoints.key,
        set: { cursorAt: next.cursorAt, note: writeNote(next), updatedAt: new Date() },
      });
  }

  async saveShipmentFailure(
    shipmentId: string,
    attemptedAt: Date,
    maxFailures: number,
  ): Promise<ShipmentCheckpointState> {
    const previous = await this.getShipmentState(shipmentId);
    const next = nextFailureState(shipmentId, previous, attemptedAt, maxFailures);
    await this.db
      .insert(syncCheckpoints)
      .values({ key: shipmentKey(shipmentId), cursorAt: next.cursorAt, note: writeNote(next) })
      .onConflictDoUpdate({
        target: syncCheckpoints.key,
        set: { cursorAt: next.cursorAt, note: writeNote(next), updatedAt: new Date() },
      });
    return next;
  }

  async markShipmentClosed(shipmentId: string): Promise<void> {
    const previous = await this.getShipmentState(shipmentId);
    const base: ShipmentCheckpointState = previous ?? {
      shipmentId,
      cursorAt: new Date(),
      consecutiveFailures: 0,
      parked: false,
      parkedAt: null,
      lastAttemptAt: null,
      closed: false,
    };
    const next: ShipmentCheckpointState = { ...base, closed: true };
    await this.db
      .insert(syncCheckpoints)
      .values({ key: shipmentKey(shipmentId), cursorAt: next.cursorAt, note: writeNote(next) })
      .onConflictDoUpdate({
        target: syncCheckpoints.key,
        set: { cursorAt: next.cursorAt, note: writeNote(next), updatedAt: new Date() },
      });
  }

  async getLastRun(): Promise<ReconciliationLastRun | null> {
    const rows = await this.db
      .select({ cursorAt: syncCheckpoints.cursorAt, note: syncCheckpoints.note })
      .from(syncCheckpoints)
      .where(sql`${syncCheckpoints.key} = ${LAST_RUN_KEY}`)
      .limit(1);
    const row = rows[0];
    if (row === undefined) return null;
    return parseLastRun(row.note);
  }

  async saveLastRun(run: ReconciliationLastRun): Promise<void> {
    const note = JSON.stringify({
      v: 1,
      runId: run.runId,
      reason: run.reason,
      status: run.status,
      startedAt: run.startedAt.toISOString(),
      finishedAt: run.finishedAt.toISOString(),
      shipmentsProcessed: run.shipmentsProcessed,
      shipmentsFailed: run.shipmentsFailed,
      readingsRecovered: run.readingsRecovered,
      alertsRecovered: run.alertsRecovered,
      incidentsAffected: run.incidentsAffected,
      parkedShipments: [...run.parkedShipments],
      errors: run.errors.map((error) => ({ ...error })),
      discrepancies: [...run.discrepancies],
    });
    await this.db
      .insert(syncCheckpoints)
      .values({ key: LAST_RUN_KEY, cursorAt: run.finishedAt, note })
      .onConflictDoUpdate({
        target: syncCheckpoints.key,
        set: { cursorAt: run.finishedAt, note, updatedAt: new Date() },
      });
  }
}

const isRecord = (value: unknown): value is Record<string, unknown> => typeof value === 'object' && value !== null;

const parseLastRun = (note: string | null): ReconciliationLastRun | null => {
  if (note === null) return null;
  let parsed: unknown;
  try {
    parsed = JSON.parse(note) as unknown;
  } catch {
    return null;
  }
  if (!isRecord(parsed)) return null;
  const finishedAt = dateOrNull(parsed['finishedAt']);
  const startedAt = dateOrNull(parsed['startedAt']);
  if (finishedAt === null || startedAt === null) return null;
  const status = parsed['status'];
  if (status !== 'ok' && status !== 'partial' && status !== 'failed') return null;
  const reason = parsed['reason'];
  if (reason !== 'scheduled' && reason !== 'manual' && reason !== 'startup' && reason !== 'silence') return null;
  const asStrings = (value: unknown): string[] =>
    Array.isArray(value) ? value.filter((item): item is string => typeof item === 'string') : [];
  const asErrors = (value: unknown): ReconciliationLastRun['errors'] => {
    if (!Array.isArray(value)) return [];
    const out: Array<{
      shipmentId: string;
      code: 'tive_unavailable' | 'tive_rejected' | 'store_failed' | 'unexpected';
    }> = [];
    for (const item of value) {
      if (!isRecord(item) || typeof item['shipmentId'] !== 'string') continue;
      const code = item['code'];
      if (code !== 'tive_unavailable' && code !== 'tive_rejected' && code !== 'store_failed' && code !== 'unexpected')
        continue;
      out.push({ shipmentId: item['shipmentId'], code });
    }
    return out;
  };
  const asInt = (value: unknown): number =>
    typeof value === 'number' && Number.isInteger(value) && value >= 0 ? value : 0;
  return {
    kind: 'last_run',
    runId: typeof parsed['runId'] === 'string' ? parsed['runId'] : '',
    reason,
    status,
    startedAt,
    finishedAt,
    shipmentsProcessed: asInt(parsed['shipmentsProcessed']),
    shipmentsFailed: asInt(parsed['shipmentsFailed']),
    readingsRecovered: asInt(parsed['readingsRecovered']),
    alertsRecovered: asInt(parsed['alertsRecovered']),
    incidentsAffected: asInt(parsed['incidentsAffected']),
    parkedShipments: asStrings(parsed['parkedShipments']),
    errors: asErrors(parsed['errors']),
    discrepancies: asStrings(parsed['discrepancies']),
  };
};
