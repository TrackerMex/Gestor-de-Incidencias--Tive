import { createHash } from 'node:crypto';
import { and, desc, eq, inArray, sql } from 'drizzle-orm';
import {
  alerts,
  auditLog,
  incidentActionReceipts,
  incidentEvents,
  incidentTiveOutbox,
  incidents,
  users,
} from '@/db/schema.ts';
import type { DbClient } from '@/db/client.ts';
import { findTiveAlertReferences } from './tive-alert-reference.ts';
import { fingerprintContent } from './content-fingerprint.ts';
import type { AuthActor } from '@/auth/domain/auth-types.ts';
import type { OutboxStore } from '@/incidents/domain/operator-action-ports.ts';
import type { ClaimedOutboxJob, FinalizeOutcome } from '@/incidents/domain/operator-action-ports.ts';
import { DASHBOARD_CHANNEL } from '@/dashboard/infrastructure/pg-change-feed.ts';
import type {
  AttendCommand,
  IncidentOperatorContext,
  ObserveCommand,
  OperatorActionStore,
  RequeueCommand,
  ResolveCommand,
  TransitionResult,
} from '@/incidents/domain/operator-action-ports.ts';
import type { HumanStatus, SyncDisplayState } from '@/incidents/domain/operator-actions.ts';
import { allowedTransition } from '@/incidents/domain/transition-policy.ts';
import {
  OperatorConflictError,
  OperatorNotFoundError,
  InvalidOperatorInputError,
} from '@/incidents/domain/operator-action-errors.ts';
import { encodeOperationsCursor } from '@/incidents/application/operations-cursor.ts';
import type { OperationsReader, OperationsView } from '@/incidents/application/operations-reader.ts';

type Tx = Parameters<Parameters<DbClient['transaction']>[0]>[0];

const sha256 = (value: unknown): string => createHash('sha256').update(JSON.stringify(value)).digest('hex');

const toHumanStatus = (value: string): HumanStatus => value as HumanStatus;

interface LockedIncident {
  readonly id: string;
  readonly status: string;
  readonly shipmentId: string | null;
  readonly alertId: string | null;
}

interface StoredReceipt {
  readonly id: string;
  readonly contentHash: string;
  readonly resultStatus: number | null;
  readonly resultBody: Record<string, unknown>;
  readonly occurredAt: Date;
}

/**
 * Unidad de trabajo transaccional de acciones humanas (R4): bloquea la fila de
 * incidencia, comprueba el recibo de idempotencia, valida contra el estado
 * vigente y persiste estado, evento, auditoría, recibo y trabajo en una sola
 * transacción con una señal SSE al confirmar (sin tocar la red de Tive).
 */
export class DrizzleOperatorStore implements OperatorActionStore, OutboxStore, OperationsReader {
  private readonly db: DbClient;

  private readonly tiveReadOnly: boolean;

  constructor(db: DbClient, options: { tiveReadOnly?: boolean } = {}) {
    this.db = db;
    this.tiveReadOnly = options.tiveReadOnly ?? false;
  }

  async getIncidentContext(incidentId: string): Promise<IncidentOperatorContext | null> {
    const rows = await this.db
      .select({
        id: incidents.id,
        status: incidents.status,
        shipmentId: incidents.shipmentId,
        alertId: incidents.alertId,
      })
      .from(incidents)
      .where(eq(incidents.id, incidentId))
      .limit(1);
    const row = rows[0];
    if (row === undefined) return null;
    if (row.alertId === null) {
      return { id: row.id, status: row.status, shipmentId: row.shipmentId, alertId: null, alertType: null, raw: null };
    }
    const alertRows = await this.db
      .select({ alertType: alerts.alertType, isClosed: alerts.isClosed, raw: alerts.raw })
      .from(alerts)
      .where(eq(alerts.alertId, row.alertId));
    const open = alertRows.find((a) => !a.isClosed) ?? alertRows[0];
    return {
      id: row.id,
      status: row.status,
      shipmentId: row.shipmentId,
      alertId: row.alertId,
      alertType: open?.alertType ?? null,
      raw: open?.raw ?? null,
    };
  }

  async applyAttend(input: AttendCommand): Promise<TransitionResult> {
    return this.db.transaction(async (tx) => {
      const incident = await this.lockIncident(tx, input.incidentId);
      const hash = fingerprintContent(input.content);
      const replay = await this.findReceipt(tx, input.incidentId, input.actor.userId, input.idempotencyKey);
      if (replay !== null) {
        if (replay.contentHash !== hash) throw new OperatorConflictError(incident.status);
        return this.replayResult(replay, incident.status);
      }
      const applied = allowedTransition(incident.status as HumanStatus, 'attend');
      if (applied === null || input.expectedStatus !== incident.status) {
        throw new OperatorConflictError(incident.status);
      }
      return this.commitTransition(tx, {
        incident,
        actor: input.actor,
        action: 'attend',
        contentHash: hash,
        idempotencyKey: input.idempotencyKey,
        expectedStatus: input.expectedStatus,
        to: applied.to,
        target: applied.target,
        occurredAt: input.now,
        eventDetail: {},
        auditDetail: { transition: { from: incident.status, to: applied.to }, target: applied.target },
      });
    });
  }

  async applyResolve(input: ResolveCommand): Promise<TransitionResult> {
    return this.db.transaction(async (tx) => {
      const incident = await this.lockIncident(tx, input.incidentId);
      const closingNotes = input.closingNotes.trim();
      if (closingNotes === '') throw new InvalidOperatorInputError('las notas de cierre son obligatorias');
      const hash = fingerprintContent(input.content);
      const replay = await this.findReceipt(tx, input.incidentId, input.actor.userId, input.idempotencyKey);
      if (replay !== null) {
        if (replay.contentHash !== hash) throw new OperatorConflictError(incident.status);
        return this.replayResult(replay, incident.status);
      }
      const applied = allowedTransition(incident.status as HumanStatus, 'resolve');
      if (applied === null || input.expectedStatus !== incident.status) {
        throw new OperatorConflictError(incident.status);
      }
      const protocol =
        input.protocol === null
          ? null
          : {
              alertType: input.protocol.alertType,
              version: sha256(input.protocol.steps),
              steps: input.protocol.steps.map((s) => ({ id: s.id, text: s.text, checked: s.checked })),
            };
      return this.commitTransition(tx, {
        incident,
        actor: input.actor,
        action: 'resolve',
        contentHash: hash,
        idempotencyKey: input.idempotencyKey,
        expectedStatus: input.expectedStatus,
        to: applied.to,
        target: applied.target,
        occurredAt: input.now,
        eventDetail: {
          outcome: input.outcome,
          closingNotes,
          protocol,
        },
        auditDetail: {
          transition: { from: incident.status, to: applied.to },
          target: applied.target,
          outcome: input.outcome,
          protocolSteps:
            protocol === null
              ? { count: 0, checked: 0 }
              : { count: protocol.steps.length, checked: protocol.steps.filter((s) => s.checked).length },
        },
      });
    });
  }

  async addObservation(input: ObserveCommand): Promise<{ receiptId: string; eventId: string; occurredAt: Date }> {
    return this.db.transaction(async (tx) => {
      const incident = await this.lockIncident(tx, input.incidentId);
      const text = input.text.trim();
      if (text === '') throw new InvalidOperatorInputError('el texto de la observación es obligatorio');
      const hash = fingerprintContent(input.content);
      const replay = await this.findReceipt(tx, input.incidentId, input.actor.userId, input.idempotencyKey);
      if (replay !== null) {
        if (replay.contentHash !== hash) throw new OperatorConflictError(incident.status);
        const eventId = replay.resultBody['eventId'];
        if (typeof eventId !== 'string') throw new Error('recibo corrupto');
        return { receiptId: replay.id, eventId, occurredAt: replay.occurredAt };
      }
      const occurredAt = input.now;
      const [event] = await tx
        .insert(incidentEvents)
        .values({
          incidentId: incident.id,
          kind: 'observation_added',
          occurredAt,
          detail: { text },
          actorUserId: input.actor.userId,
        })
        .returning({ id: incidentEvents.id });
      if (event === undefined) throw new Error('no se pudo registrar la observación');
      const receiptId = await this.insertReceipt(tx, {
        incidentId: incident.id,
        actorId: input.actor.userId,
        key: input.idempotencyKey,
        action: 'observe',
        hash,
        expectedStatus: null,
        status: 201,
        body: { eventId: String(event.id) },
        syncStatus: null,
        syncReason: null,
        occurredAt,
      });
      await this.insertAudit(tx, {
        actorId: input.actor.userId,
        action: 'incidents:observe',
        targetId: incident.id,
        detail: { eventId: event.id, operationId: receiptId },
        occurredAt,
      });
      await this.notify(tx);
      return { receiptId, eventId: String(event.id), occurredAt };
    });
  }

  async requeue(input: RequeueCommand): Promise<TransitionResult> {
    return this.db.transaction(async (tx) => {
      const incident = await this.lockIncident(tx, input.incidentId);
      if (this.tiveReadOnly) throw new OperatorConflictError(incident.status);
      const hash = fingerprintContent(input.content);
      const replay = await this.findReceipt(tx, input.incidentId, input.actor.userId, input.idempotencyKey);
      if (replay !== null) {
        if (replay.contentHash !== hash) throw new OperatorConflictError(incident.status);
        return this.replayResult(replay, incident.status);
      }
      const failed = await this.findOutboxJob(tx, input.failedOperationId);
      if (
        failed === null ||
        failed.incidentId !== incident.id ||
        failed.state !== 'failed' ||
        !(await this.isVigenteFailure(tx, incident.id, failed.id))
      ) {
        throw new OperatorConflictError(incident.status);
      }
      const destination = await this.resolveDestination(tx, incident);
      if (destination === null) throw new OperatorConflictError(incident.status);
      const occurredAt = input.now;
      const [event] = await tx
        .insert(incidentEvents)
        .values({
          incidentId: incident.id,
          kind: 'sync_requeued',
          occurredAt,
          detail: { failedJobId: failed.id, failedOperationId: input.failedOperationId },
          actorUserId: input.actor.userId,
        })
        .returning({ id: incidentEvents.id });
      if (event === undefined) throw new Error('no se pudo registrar la reprogramación');
      const receiptId = await this.insertReceipt(tx, {
        incidentId: incident.id,
        actorId: input.actor.userId,
        key: input.idempotencyKey,
        action: 'requeue',
        hash,
        expectedStatus: null,
        status: 202,
        body: { syncStatus: 'pending', syncReason: null },
        syncStatus: 'pending',
        syncReason: null,
        occurredAt,
      });
      const jobId = await this.insertJob(tx, {
        receiptId,
        incidentId: incident.id,
        shipmentId: destination.shipmentId,
        alertId: destination.alertId,
        target: failed.targetStatus,
        requeuedFrom: failed.id,
        now: occurredAt,
      });
      await this.updateReceiptBody(tx, receiptId, (body) => ({ ...body, jobId, newJobId: jobId }));
      await this.supersedeExcept(tx, incident.id, jobId);
      await this.insertAudit(tx, {
        actorId: input.actor.userId,
        action: 'incidents:requeue',
        targetId: incident.id,
        detail: { eventId: event.id, operationId: receiptId, failedJobId: failed.id, newJobId: jobId },
        occurredAt,
      });
      await this.notify(tx);
      return {
        receiptId,
        status: toHumanStatus(incident.status),
        syncStatus: 'pending',
        syncReason: null,
        jobId,
        reused: false,
      };
    });
  }

  async getOperations(
    incidentId: string,
    input: { before: { occurredAt: string; id: string } | null; limit: number },
  ): Promise<OperationsView | null> {
    const incidentRows = await this.db
      .select({ id: incidents.id, status: incidents.status })
      .from(incidents)
      .where(eq(incidents.id, incidentId))
      .limit(1);
    const incident = incidentRows[0];
    if (incident === undefined) return null;

    const attended = await this.db
      .select({ actorId: incidentEvents.actorUserId, occurredAt: incidentEvents.occurredAt })
      .from(incidentEvents)
      .where(and(eq(incidentEvents.incidentId, incidentId), eq(incidentEvents.kind, 'attended')))
      .orderBy(desc(incidentEvents.occurredAt), desc(incidentEvents.id))
      .limit(1);
    const attendedRow = attended[0];
    let attendedBy: OperationsView['attendedBy'] = null;
    if (attendedRow?.actorId !== undefined && attendedRow.actorId !== null) {
      const actorRows = await this.db
        .select({ id: users.id, email: users.email, role: users.role })
        .from(users)
        .where(eq(users.id, attendedRow.actorId))
        .limit(1);
      const actor = actorRows[0];
      if (actor !== undefined)
        attendedBy = { id: actor.id, email: actor.email, role: actor.role as 'admin' | 'monitorista' };
    }

    const latestReceipts = await this.db
      .select({
        id: incidentActionReceipts.id,
        syncStatus: incidentActionReceipts.syncStatus,
        syncReason: incidentActionReceipts.syncReason,
      })
      .from(incidentActionReceipts)
      .where(
        and(
          eq(incidentActionReceipts.incidentId, incidentId),
          inArray(incidentActionReceipts.action, ['attend', 'resolve', 'requeue']),
        ),
      )
      .orderBy(desc(incidentActionReceipts.occurredAt), desc(incidentActionReceipts.id))
      .limit(1);
    const latest = latestReceipts[0];
    let sync: OperationsView['sync'] = null;
    if (this.tiveReadOnly) {
      sync = {
        operationId: latest?.id ?? null,
        targetStatus: null,
        state: 'read_only',
        nextAttemptAt: null,
        reasonCode: 'read_only',
        failedJobId: null,
      };
    } else if (latest !== undefined) {
      const jobRows = await this.db
        .select({
          id: incidentTiveOutbox.id,
          targetStatus: incidentTiveOutbox.targetStatus,
          state: incidentTiveOutbox.state,
          nextAttemptAt: incidentTiveOutbox.nextAttemptAt,
          lastErrorCode: incidentTiveOutbox.lastErrorCode,
        })
        .from(incidentTiveOutbox)
        .where(eq(incidentTiveOutbox.receiptId, latest.id))
        .limit(1);
      const job = jobRows[0];
      if (job === undefined) {
        sync = {
          operationId: latest.id,
          targetStatus: null,
          state: (latest.syncStatus ?? 'not_applicable') as SyncDisplayState,
          nextAttemptAt: null,
          reasonCode: latest.syncReason,
          failedJobId: null,
        };
      } else {
        sync = {
          operationId: latest.id,
          targetStatus: job.targetStatus === 1 || job.targetStatus === 2 ? job.targetStatus : null,
          state: job.state as SyncDisplayState,
          nextAttemptAt: job.nextAttemptAt === null ? null : (job.nextAttemptAt as Date).toISOString(),
          reasonCode: job.lastErrorCode,
          failedJobId: job.state === 'failed' ? job.id : null,
        };
      }
    }
    const conditions = [eq(incidentEvents.incidentId, incidentId)];
    if (input.before !== null) {
      conditions.push(
        sql`(${incidentEvents.occurredAt}, ${incidentEvents.id}) < (${input.before?.occurredAt}::timestamptz, ${input.before?.id}::bigint)`,
      );
    }
    const eventRows = await this.db
      .select({
        id: incidentEvents.id,
        kind: incidentEvents.kind,
        occurredAt: incidentEvents.occurredAt,
        detail: incidentEvents.detail,
        actorId: incidentEvents.actorUserId,
      })
      .from(incidentEvents)
      .where(and(...conditions))
      .orderBy(desc(incidentEvents.occurredAt), desc(incidentEvents.id))
      .limit(input.limit + 1);
    const page = eventRows.slice(0, input.limit);
    const actorIds = [...new Set(page.map((e) => e.actorId).filter((id): id is string => id !== null))];
    const actorRows =
      actorIds.length === 0
        ? []
        : await this.db
            .select({ id: users.id, email: users.email, role: users.role })
            .from(users)
            .where(inArray(users.id, actorIds));
    const actorById = new Map(
      actorRows.map((a) => [a.id, { id: a.id, email: a.email, role: a.role as 'admin' | 'monitorista' }]),
    );
    const items = page.map((e) => ({
      id: String(e.id),
      kind: e.kind,
      occurredAt: (e.occurredAt as Date).toISOString(),
      actor: e.actorId === null ? null : (actorById.get(e.actorId) ?? null),
      detail: e.detail as Record<string, unknown> | null,
    }));
    const last = page[page.length - 1];
    return {
      incident: { id: incident.id, status: toHumanStatus(incident.status) },
      attendedBy,
      sync: sync as OperationsView['sync'],
      events: items,
      nextCursor:
        eventRows.length <= input.limit || last === undefined
          ? null
          : encodeOperationsCursor({ occurredAt: (last.occurredAt as Date).toISOString(), id: String(last.id) }),
    };
  }

  async claimNext(
    now: Date,
    workerId: string,
    claimTtlMs: number,
    maxAttempts: number,
  ): Promise<ClaimedOutboxJob | null> {
    return this.db.transaction(async (tx) => {
      const rows = await tx
        .select({
          id: incidentTiveOutbox.id,
          receiptId: incidentTiveOutbox.receiptId,
          incidentId: incidentTiveOutbox.incidentId,
          shipmentId: incidentTiveOutbox.shipmentId,
          alertId: incidentTiveOutbox.alertId,
          targetStatus: incidentTiveOutbox.targetStatus,
          attempts: incidentTiveOutbox.attempts,
        })
        .from(incidentTiveOutbox)
        .where(
          sql`${incidentTiveOutbox.state} IN ('pending', 'retrying') AND ${incidentTiveOutbox.nextAttemptAt} <= ${now}::timestamptz AND ${incidentTiveOutbox.attempts} < ${maxAttempts} AND (${incidentTiveOutbox.claimedBy} IS NULL OR ${incidentTiveOutbox.claimedAt} < ${new Date(now.getTime() - claimTtlMs)}::timestamptz)`,
        )
        .orderBy(incidentTiveOutbox.nextAttemptAt, incidentTiveOutbox.seq)
        .limit(1)
        .for('update', { skipLocked: true });
      const row = rows[0];
      if (row === undefined) return null;
      await tx
        .update(incidentTiveOutbox)
        .set({ claimedBy: workerId, claimedAt: now, attempts: sql`${incidentTiveOutbox.attempts} + 1` })
        .where(eq(incidentTiveOutbox.id, row.id));
      return {
        id: row.id,
        receiptId: row.receiptId,
        incidentId: row.incidentId,
        shipmentId: row.shipmentId,
        alertId: row.alertId,
        targetStatus: row.targetStatus as 1 | 2,
        attempts: row.attempts + 1,
      };
    });
  }

  async finalize(jobId: string, outcome: FinalizeOutcome, now: Date): Promise<void> {
    await this.db.transaction(async (tx) => {
      if (outcome.kind === 'synced') {
        await tx
          .update(incidentTiveOutbox)
          .set({ state: 'synced', syncedAt: now, lastErrorCode: null, claimedBy: null, claimedAt: null })
          .where(eq(incidentTiveOutbox.id, jobId));
      } else if (outcome.kind === 'retry') {
        await tx
          .update(incidentTiveOutbox)
          .set({
            state: 'retrying',
            nextAttemptAt: outcome.nextAttemptAt,
            lastErrorCode: outcome.errorCode,
            claimedBy: null,
            claimedAt: null,
          })
          .where(eq(incidentTiveOutbox.id, jobId));
      } else {
        await tx
          .update(incidentTiveOutbox)
          .set({ state: 'failed', lastErrorCode: outcome.errorCode, claimedBy: null, claimedAt: null })
          .where(eq(incidentTiveOutbox.id, jobId));
      }
      await this.notify(tx);
    });
  }

  async markSupersededExcept(incidentId: string, jobId: string): Promise<void> {
    await this.db.transaction(async (tx) => {
      await this.supersedeExcept(tx, incidentId, jobId);
      await this.notify(tx);
    });
  }

  async supersedeJob(jobId: string): Promise<void> {
    await this.db.transaction(async (tx) => {
      await tx
        .update(incidentTiveOutbox)
        .set({ state: 'superseded', claimedBy: null, claimedAt: null })
        .where(eq(incidentTiveOutbox.id, jobId));
    });
  }

  async failStuckExhausted(now: Date, maxAttempts: number): Promise<string | null> {
    return this.db.transaction(async (tx) => {
      const rows = await tx
        .select({ id: incidentTiveOutbox.id })
        .from(incidentTiveOutbox)
        .where(
          sql`${incidentTiveOutbox.state} IN ('pending', 'retrying') AND ${incidentTiveOutbox.attempts} >= ${maxAttempts} AND (${incidentTiveOutbox.claimedBy} IS NULL OR ${incidentTiveOutbox.claimedAt} < ${now}::timestamptz)`,
        )
        .orderBy(incidentTiveOutbox.nextAttemptAt, incidentTiveOutbox.seq)
        .limit(1)
        .for('update', { skipLocked: true });
      const row = rows[0];
      if (row === undefined) return null;
      await tx
        .update(incidentTiveOutbox)
        .set({ state: 'failed', lastErrorCode: 'exhausted', claimedBy: null, claimedAt: null })
        .where(eq(incidentTiveOutbox.id, row.id));
      await this.notify(tx);
      return row.id;
    });
  }

  async getLatestTransition(incidentId: string): Promise<{ receiptId: string; jobId: string | null } | null> {
    const receipts = await this.db
      .select({ id: incidentActionReceipts.id })
      .from(incidentActionReceipts)
      .where(
        and(
          eq(incidentActionReceipts.incidentId, incidentId),
          inArray(incidentActionReceipts.action, ['attend', 'resolve', 'requeue']),
        ),
      )
      .orderBy(desc(incidentActionReceipts.occurredAt), desc(incidentActionReceipts.id))
      .limit(1);
    const receipt = receipts[0];
    if (receipt === undefined) return null;
    const jobs = await this.db
      .select({ id: incidentTiveOutbox.id })
      .from(incidentTiveOutbox)
      .where(eq(incidentTiveOutbox.receiptId, receipt.id))
      .limit(1);
    return { receiptId: receipt.id, jobId: jobs[0]?.id ?? null };
  }

  private async lockIncident(tx: Tx, incidentId: string): Promise<LockedIncident> {
    const rows = await tx
      .select({
        id: incidents.id,
        status: incidents.status,
        shipmentId: incidents.shipmentId,
        alertId: incidents.alertId,
      })
      .from(incidents)
      .where(eq(incidents.id, incidentId))
      .limit(1)
      .for('update');
    const row = rows[0];
    if (row === undefined) throw new OperatorNotFoundError('incidencia no encontrada');
    return row;
  }

  private async findReceipt(tx: Tx, incidentId: string, actorId: string, key: string): Promise<StoredReceipt | null> {
    const rows = await tx
      .select({
        id: incidentActionReceipts.id,
        contentHash: incidentActionReceipts.contentHash,
        resultStatus: incidentActionReceipts.resultStatus,
        resultBody: incidentActionReceipts.resultBody,
        occurredAt: incidentActionReceipts.occurredAt,
      })
      .from(incidentActionReceipts)
      .where(
        and(
          eq(incidentActionReceipts.incidentId, incidentId),
          eq(incidentActionReceipts.actorUserId, actorId),
          eq(incidentActionReceipts.idempotencyKey, key),
        ),
      )
      .limit(1);
    const row = rows[0];
    if (row === undefined) return null;
    return {
      id: row.id,
      contentHash: row.contentHash,
      resultStatus: row.resultStatus,
      resultBody: (row.resultBody ?? {}) as Record<string, unknown>,
      occurredAt: row.occurredAt,
    };
  }

  private replayResult(replay: StoredReceipt, currentStatus: string): TransitionResult {
    return {
      receiptId: replay.id,
      status: toHumanStatus(currentStatus),
      syncStatus: this.tiveReadOnly
        ? 'read_only'
        : ((replay.resultBody['syncStatus'] as TransitionResult['syncStatus']) ?? 'pending'),
      syncReason: this.tiveReadOnly ? 'read_only' : ((replay.resultBody['syncReason'] as string | null) ?? null),
      jobId: this.tiveReadOnly ? null : ((replay.resultBody['jobId'] as string | null) ?? null),
      reused: true,
    };
  }

  private async commitTransition(
    tx: Tx,
    input: {
      incident: LockedIncident;
      actor: AuthActor;
      action: 'attend' | 'resolve';
      contentHash: string;
      idempotencyKey: string;
      expectedStatus: string;
      to: HumanStatus;
      target: 1 | 2;
      occurredAt: Date;
      eventDetail: unknown;
      auditDetail: Record<string, unknown>;
    },
  ): Promise<TransitionResult> {
    await tx.update(incidents).set({ status: input.to }).where(eq(incidents.id, input.incident.id));
    const kind = input.action === 'attend' ? 'attended' : 'resolved';
    const [event] = await tx
      .insert(incidentEvents)
      .values({
        incidentId: input.incident.id,
        kind,
        occurredAt: input.occurredAt,
        detail: input.eventDetail as Record<string, unknown>,
        actorUserId: input.actor.userId,
      })
      .returning({ id: incidentEvents.id });
    if (event === undefined) throw new Error('no se pudo registrar el evento');
    const destination = this.tiveReadOnly ? null : await this.resolveDestination(tx, input.incident);
    let syncStatus: TransitionResult['syncStatus'];
    let syncReason: string | null = null;
    let jobId: string | null = null;
    if (this.tiveReadOnly) {
      syncStatus = 'read_only';
      syncReason = 'read_only';
    } else if (destination === null) {
      if (input.incident.shipmentId === null || input.incident.alertId === null) {
        syncStatus = 'not_applicable';
        syncReason = 'missing_ids';
      } else {
        syncStatus = 'blocked';
        syncReason = 'unconfirmed_link';
      }
    } else {
      syncStatus = 'pending';
    }
    const receiptId = await this.insertReceipt(tx, {
      incidentId: input.incident.id,
      actorId: input.actor.userId,
      key: input.idempotencyKey,
      action: input.action,
      hash: input.contentHash,
      expectedStatus: input.expectedStatus,
      status: syncStatus === 'pending' ? 202 : 200,
      body: { syncStatus, syncReason, jobId },
      syncStatus,
      syncReason,
      occurredAt: input.occurredAt,
    });
    if (destination !== null) {
      jobId = await this.insertJob(tx, {
        receiptId,
        incidentId: input.incident.id,
        shipmentId: destination.shipmentId,
        alertId: destination.alertId,
        target: input.target,
        requeuedFrom: null,
        now: input.occurredAt,
      });
      await this.updateReceiptBody(tx, receiptId, (body) => ({ ...body, jobId }));
    }
    if (jobId !== null || this.tiveReadOnly) await this.supersedeExcept(tx, input.incident.id, jobId);
    await this.insertAudit(tx, {
      actorId: input.actor.userId,
      action: input.action === 'attend' ? 'incidents:attend' : 'incidents:resolve',
      targetId: input.incident.id,
      detail: { eventId: event.id, operationId: receiptId, ...input.auditDetail },
      occurredAt: input.occurredAt,
    });
    await this.notify(tx);
    return { receiptId, status: input.to, syncStatus, syncReason, jobId, reused: false };
  }

  private async resolveDestination(
    tx: Tx,
    incident: LockedIncident,
  ): Promise<{ shipmentId: string; alertId: string } | null> {
    if (incident.shipmentId === null || incident.alertId === null) return null;
    const rows = await findTiveAlertReferences(tx, incident.alertId);
    if (rows.length === 0) return null;
    return { shipmentId: incident.shipmentId, alertId: incident.alertId };
  }

  private async insertReceipt(
    tx: Tx,
    input: {
      incidentId: string;
      actorId: string;
      key: string;
      action: string;
      hash: string;
      expectedStatus: string | null;
      status: number | null;
      body: Record<string, unknown>;
      syncStatus: string | null;
      syncReason: string | null;
      occurredAt: Date;
    },
  ): Promise<string> {
    try {
      const [row] = await tx
        .insert(incidentActionReceipts)
        .values({
          incidentId: input.incidentId,
          actorUserId: input.actorId,
          idempotencyKey: input.key,
          action: input.action,
          contentHash: input.hash,
          expectedStatus: input.expectedStatus,
          resultStatus: input.status,
          resultBody: input.body,
          syncStatus: input.syncStatus,
          syncReason: input.syncReason,
          occurredAt: input.occurredAt,
        })
        .returning({ id: incidentActionReceipts.id });
      if (row === undefined) throw new Error('no se pudo guardar el recibo');
      return row.id;
    } catch (error) {
      if (pgCode(error) === '23505') {
        const replay = await this.findReceipt(tx, input.incidentId, input.actorId, input.key);
        if (replay !== null) {
          if (replay.contentHash !== input.hash) {
            const incident = await this.lockIncident(tx, input.incidentId);
            throw new OperatorConflictError(incident.status);
          }
          return replay.id;
        }
      }
      throw new Error('no se pudo guardar el recibo');
    }
  }

  private async updateReceiptBody(
    tx: Tx,
    receiptId: string,
    patch: (body: Record<string, unknown>) => Record<string, unknown>,
  ): Promise<void> {
    const rows = await tx
      .select({ body: incidentActionReceipts.resultBody })
      .from(incidentActionReceipts)
      .where(eq(incidentActionReceipts.id, receiptId))
      .limit(1);
    const current = (rows[0]?.body ?? {}) as Record<string, unknown>;
    await tx
      .update(incidentActionReceipts)
      .set({ resultBody: patch(current) })
      .where(eq(incidentActionReceipts.id, receiptId));
  }

  private async insertJob(
    tx: Tx,
    input: {
      receiptId: string;
      incidentId: string;
      shipmentId: string;
      alertId: string;
      target: 1 | 2;
      requeuedFrom: string | null;
      now: Date;
    },
  ): Promise<string> {
    const [row] = await tx
      .insert(incidentTiveOutbox)
      .values({
        receiptId: input.receiptId,
        incidentId: input.incidentId,
        shipmentId: input.shipmentId,
        alertId: input.alertId,
        targetStatus: input.target,
        attempts: 0,
        nextAttemptAt: input.now,
        state: 'pending',
        requeuedFromJobId: input.requeuedFrom,
        createdAt: input.now,
      })
      .returning({ id: incidentTiveOutbox.id });
    if (row === undefined) throw new Error('no se pudo encolar la sincronización');
    return row.id;
  }

  private async supersedeExcept(tx: Tx, incidentId: string, jobId: string | null): Promise<void> {
    await tx
      .update(incidentTiveOutbox)
      .set({ state: 'superseded' })
      .where(
        sql`${incidentTiveOutbox.incidentId} = ${incidentId} AND ${incidentTiveOutbox.id} IS DISTINCT FROM ${jobId}::uuid AND ${incidentTiveOutbox.state} IN ('pending', 'retrying')`,
      );
  }

  private async findOutboxJob(
    tx: Tx,
    jobId: string,
  ): Promise<{ id: string; incidentId: string; state: string; targetStatus: 1 | 2 } | null> {
    const rows = await tx
      .select({
        id: incidentTiveOutbox.id,
        incidentId: incidentTiveOutbox.incidentId,
        state: incidentTiveOutbox.state,
        targetStatus: incidentTiveOutbox.targetStatus,
      })
      .from(incidentTiveOutbox)
      .where(eq(incidentTiveOutbox.id, jobId))
      .limit(1);
    const row = rows[0];
    if (row === undefined || (row.targetStatus !== 1 && row.targetStatus !== 2)) return null;
    return { id: row.id, incidentId: row.incidentId, state: row.state, targetStatus: row.targetStatus };
  }

  private async isVigenteFailure(tx: Tx, incidentId: string, jobId: string): Promise<boolean> {
    const rows = await tx
      .select({ id: incidentTiveOutbox.id })
      .from(incidentTiveOutbox)
      .where(eq(incidentTiveOutbox.incidentId, incidentId))
      .orderBy(desc(incidentTiveOutbox.seq))
      .limit(1);
    return rows[0]?.id === jobId;
  }

  private async insertAudit(
    tx: Tx,
    input: { actorId: string; action: string; targetId: string | null; detail: unknown; occurredAt: Date },
  ): Promise<void> {
    try {
      await tx.insert(auditLog).values({
        actorUserId: input.actorId,
        action: input.action,
        targetId: input.targetId,
        detail: input.detail as Record<string, unknown>,
        occurredAt: input.occurredAt,
      });
    } catch {
      throw new Error('no se pudo registrar la auditoría');
    }
  }

  private async notify(tx: Tx): Promise<void> {
    await tx.execute(sql`SELECT pg_notify(${DASHBOARD_CHANNEL}, '{}')`);
  }
}

interface LockedIncident {
  readonly id: string;
  readonly status: string;
  readonly shipmentId: string | null;
  readonly alertId: string | null;
}

interface StoredReceipt {
  readonly id: string;
  readonly contentHash: string;
  readonly resultStatus: number | null;
  readonly resultBody: Record<string, unknown>;
  readonly occurredAt: Date;
}

const pgCode = (error: unknown): string | undefined => {
  if (typeof error !== 'object' || error === null || !('cause' in error)) return undefined;
  const cause = (error as { cause?: unknown }).cause;
  if (typeof cause !== 'object' || cause === null || !('code' in cause)) return undefined;
  return typeof (cause as { code?: unknown }).code === 'string' ? (cause as { code: string }).code : undefined;
};
