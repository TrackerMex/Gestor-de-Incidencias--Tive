import type {
  ActiveShipmentContextReader,
  ReconciliationTrigger,
} from '@/reconciliation/domain/reconciliation-ports.ts';
import type { ActiveShipmentSnapshot } from '@/reconciliation/domain/reconciliation-types.ts';
import type {
  GapClock,
  GapEvaluation,
  GapMetrics,
  ReadingProbe,
  WebhookReceptionReader,
} from '@/gap-detection/domain/gap-ports.ts';
import type {
  GapAlarmKind,
  GapMotive,
  GapProposal,
  GapSuppressionCause,
  PublicWebhookView,
} from '@/gap-detection/domain/gap-types.ts';
import type { ReconciliationScope } from '@/reconciliation/domain/reconciliation-types.ts';

export interface GapDetectorConfig {
  readonly webhookSilenceMs: number;
  readonly deviceGraceMs: number;
  readonly contextMaxAgeMs: number;
  readonly triggerCooldownMs: number;
}

export interface GapDetectorDeps {
  readonly trigger: ReconciliationTrigger | undefined;
  readonly context: ActiveShipmentContextReader;
  readonly reception: WebhookReceptionReader;
  readonly readings: ReadingProbe;
  readonly config: GapDetectorConfig;
  readonly clock: GapClock;
  readonly metrics: GapMetrics;
}

interface DeviceOverdue {
  readonly shipmentId: string;
  readonly key: string;
  readonly overdueMs: number;
}

/**
 * Detector de huecos de recepción (R3–R8): evalúa arranque, silencio global
 * y huecos por dispositivo con reloj inyectado, propone como máximo una ronda
 * por ciclo a la puerta compartida de #7 y rearma episodios al recuperarse.
 * Cada episodio alarma una sola vez; `busy`/`unavailable` conservan todo.
 */
export class GapDetector {
  private readonly trigger: ReconciliationTrigger | undefined;
  private readonly context: ActiveShipmentContextReader;
  private readonly reception: WebhookReceptionReader;
  private readonly readings: ReadingProbe;
  private readonly config: GapDetectorConfig;
  private readonly clock: GapClock;
  private readonly metrics: GapMetrics;
  private startupPending = true;
  private globalCovered = false;
  private globalAlarmed = false;
  private deviceCovered = new Set<string>();
  private deviceAlarmed = new Set<string>();
  private lastAcceptedMono: number | null = null;
  private firstSeen = new Map<string, number>();
  private evaluations = 0;

  constructor(deps: GapDetectorDeps) {
    this.trigger = deps.trigger;
    this.context = deps.context;
    this.reception = deps.reception;
    this.readings = deps.readings;
    this.config = deps.config;
    this.clock = deps.clock;
    this.metrics = deps.metrics;
  }

  /** Ciclos de evaluación completados (R9: el estado público exige al menos uno). */
  get evaluationCount(): number {
    return this.evaluations;
  }

  async evaluate(): Promise<GapEvaluation> {
    const now = this.clock.wallNow();
    const mono = this.clock.monotonicNow();
    const alarms: GapAlarmKind[] = [];
    const causes: GapSuppressionCause[] = [];
    const proposals: GapProposal[] = [];

    let receptionAt: Date | null = null;
    let receptionOk = true;
    try {
      receptionAt = await this.reception.getLastWebhookAt();
    } catch {
      receptionOk = false;
      causes.push('reception_error');
      this.metrics.cause('reception_error');
    }
    const receptionAgeMs = receptionAt === null ? null : Math.max(0, now.getTime() - receptionAt.getTime());
    this.metrics.setReceptionAgeMs(receptionOk ? receptionAgeMs : null);

    let snapshot: ActiveShipmentSnapshot | null = null;
    let contextInvalid: GapSuppressionCause | null = null;
    try {
      const loaded = await this.context.loadSnapshot();
      if (loaded === null) {
        contextInvalid = 'context_missing';
      } else if (now.getTime() - loaded.observedAt.getTime() > this.config.contextMaxAgeMs) {
        contextInvalid = 'context_stale';
      } else {
        snapshot = loaded;
      }
    } catch {
      contextInvalid = 'context_error';
    }
    if (contextInvalid !== null) {
      causes.push(contextInvalid);
      this.metrics.cause(contextInvalid);
    }
    const activeShipments = snapshot === null ? null : snapshot.shipments.length;
    this.metrics.setActiveShipments(activeShipments);

    if (snapshot !== null) {
      const present = new Set(snapshot.shipments.map((entry) => entry.shipmentId));
      for (const entry of snapshot.shipments) {
        if (!this.firstSeen.has(entry.shipmentId)) this.firstSeen.set(entry.shipmentId, now.getTime());
      }
      for (const known of [...this.firstSeen.keys()]) {
        if (!present.has(known)) this.firstSeen.delete(known);
      }
    }

    // Silencio global (R4): recepción o inicio conocido más temprano.
    let globalDue = false;
    if (receptionOk && snapshot !== null && snapshot.shipments.length > 0) {
      const earliest = Math.min(
        ...snapshot.shipments.map(
          (entry) => entry.startedAt?.getTime() ?? this.firstSeen.get(entry.shipmentId) ?? now.getTime(),
        ),
      );
      const referenceMs = Math.max(receptionAt?.getTime() ?? Number.NEGATIVE_INFINITY, earliest);
      globalDue = now.getTime() - referenceMs >= this.config.webhookSilenceMs;
      if (!globalDue) {
        this.globalCovered = false;
        this.globalAlarmed = false;
      } else if (!this.globalAlarmed) {
        this.globalAlarmed = true;
        alarms.push('global_silence');
        this.metrics.alarm('global_silence');
      }
    }

    // Huecos por dispositivo (R5): ventana (inicio, ahora] e intervalo+margen.
    const overdue: DeviceOverdue[] = [];
    let eligibleDevices = 0;
    if (snapshot !== null) {
      for (const shipment of snapshot.shipments) {
        if (shipment.devicesUnknown) continue;
        for (const device of shipment.devices) {
          const intervalMs =
            device.transmissionIntervalMinutes === null ? null : device.transmissionIntervalMinutes * 60_000;
          if (intervalMs === null || !(intervalMs > 0)) continue;
          eligibleDevices += 1;
          const activeSinceMs = device.activeSince.getTime();
          let latest: Date | null = null;
          try {
            latest = await this.readings.getLatestEntryTime(
              device.deviceId,
              shipment.shipmentId,
              device.activeSince,
              now,
            );
          } catch {
            causes.push('probe_error');
            this.metrics.cause('probe_error');
            continue;
          }
          const baseMs = Math.max(activeSinceMs, latest?.getTime() ?? Number.NEGATIVE_INFINITY);
          if (now.getTime() - baseMs >= intervalMs + this.config.deviceGraceMs) {
            overdue.push({
              shipmentId: shipment.shipmentId,
              key: `${shipment.shipmentId}|${device.deviceId}|${activeSinceMs}`,
              overdueMs: now.getTime() - baseMs,
            });
          }
        }
      }
    }
    this.metrics.setEligibleDevices(eligibleDevices);

    // Rearme de episodios de dispositivo: lectura fresca o fin de asociación.
    if (snapshot !== null) {
      const current = new Set(overdue.map((entry) => entry.key));
      for (const key of [...this.deviceCovered]) {
        if (!current.has(key)) this.deviceCovered.delete(key);
      }
      for (const key of [...this.deviceAlarmed]) {
        if (!current.has(key)) this.deviceAlarmed.delete(key);
      }
    }
    for (const entry of overdue) {
      if (!this.deviceAlarmed.has(entry.key)) {
        this.deviceAlarmed.add(entry.key);
        alarms.push('device_gap');
        this.metrics.alarm('device_gap');
      }
    }

    // Selección: arranque, global y puntuales por hueco más antiguo (R7).
    interface Ranked {
      readonly scope: ReconciliationScope;
      readonly motive: GapMotive;
    }
    const ranked: Ranked[] = [];
    if (this.startupPending) ranked.push({ scope: { kind: 'full' }, motive: 'startup' });
    if (globalDue) ranked.push({ scope: { kind: 'full' }, motive: 'webhook_silence' });
    const byShipment = new Map<string, DeviceOverdue>();
    for (const entry of [...overdue].sort(
      (a, b) => b.overdueMs - a.overdueMs || (a.shipmentId < b.shipmentId ? -1 : 1),
    )) {
      if (!byShipment.has(entry.shipmentId)) byShipment.set(entry.shipmentId, entry);
    }
    const overdueByShipment = (shipmentId: string): DeviceOverdue[] =>
      overdue.filter((entry) => entry.shipmentId === shipmentId);
    const isCovered = (item: Ranked): boolean => {
      if (item.motive === 'webhook_silence') return this.globalCovered;
      if (item.motive === 'device_gap' && item.scope.kind === 'shipment') {
        const keys = overdueByShipment(item.scope.shipmentId);
        return keys.length > 0 && keys.every((entry) => this.deviceCovered.has(entry.key));
      }
      return false;
    };
    for (const entry of byShipment.values()) {
      ranked.push({ scope: { kind: 'shipment', shipmentId: entry.shipmentId }, motive: 'device_gap' });
    }
    for (const item of ranked) {
      if (!isCovered(item) || item.motive === 'startup') continue;
      proposals.push({ scope: item.scope, motive: item.motive, result: 'covered' });
      this.metrics.countProposal(item.motive, item.scope.kind, 'covered');
    }
    const attempt = ranked.find((item) => !isCovered(item) || item.motive === 'startup');
    if (contextInvalid !== null && receptionOk) {
      proposals.push({ scope: { kind: 'full' }, motive: 'webhook_silence', result: 'missing_context' });
      this.metrics.countProposal('webhook_silence', 'full', 'missing_context');
    }

    if (attempt !== undefined) {
      if (this.lastAcceptedMono !== null && mono - this.lastAcceptedMono < this.config.triggerCooldownMs) {
        proposals.push({ scope: attempt.scope, motive: attempt.motive, result: 'cooldown' });
        this.metrics.countProposal(attempt.motive, attempt.scope.kind, 'cooldown');
      } else if (this.trigger === undefined) {
        proposals.push({ scope: attempt.scope, motive: attempt.motive, result: 'unavailable' });
        this.metrics.countProposal(attempt.motive, attempt.scope.kind, 'unavailable');
      } else {
        let outcome: GapProposal['result'];
        try {
          const response = await this.trigger.requestRun({
            scope: attempt.scope,
            reason: attempt.motive === 'startup' ? 'startup' : 'silence',
          });
          outcome = response.status;
        } catch {
          outcome = 'unavailable';
        }
        proposals.push({ scope: attempt.scope, motive: attempt.motive, result: outcome });
        this.metrics.countProposal(attempt.motive, attempt.scope.kind, outcome);
        if (outcome === 'accepted') {
          this.lastAcceptedMono = mono;
          this.consume(attempt, overdue, globalDue);
        }
      }
    }

    const publicStatus = this.buildPublicStatus(now, receptionAt, activeShipments);
    this.evaluations += 1;
    return {
      evaluatedAt: now,
      receptionAt,
      receptionAgeMs,
      activeShipments,
      eligibleDevices,
      alarms,
      proposals,
      causes,
      publicStatus,
    };
  }

  /** Vista pública servida por `GET /api/dashboard/webhook-status` (R9). */
  async peekPublicStatus(): Promise<PublicWebhookView | null> {
    if (this.evaluations === 0) return null;
    const now = this.clock.wallNow();
    let receptionAt: Date | null;
    try {
      receptionAt = await this.reception.getLastWebhookAt();
    } catch {
      return null;
    }
    let activeShipments: number | null = null;
    try {
      const snapshot = await this.context.loadSnapshot();
      if (snapshot !== null && now.getTime() - snapshot.observedAt.getTime() <= this.config.contextMaxAgeMs) {
        activeShipments = snapshot.shipments.length;
      }
    } catch {
      activeShipments = null;
    }
    return this.buildPublicStatus(now, receptionAt, activeShipments);
  }

  private consume(
    attempt: { scope: ReconciliationScope; motive: GapMotive },
    overdue: DeviceOverdue[],
    globalDue: boolean,
  ): void {
    if (attempt.scope.kind === 'full') {
      this.startupPending = false;
      // Solo cubre episodios pendientes en este ciclo, no futuros.
      if (globalDue) this.globalCovered = true;
      for (const entry of overdue) this.deviceCovered.add(entry.key);
      return;
    }
    for (const entry of overdue) {
      if (entry.shipmentId === attempt.scope.shipmentId) this.deviceCovered.add(entry.key);
    }
  }

  private buildPublicStatus(now: Date, receptionAt: Date | null, activeShipments: number | null): PublicWebhookView {
    const ageMs = receptionAt === null ? null : Math.max(0, now.getTime() - receptionAt.getTime());
    let status: PublicWebhookView['status'];
    if (ageMs !== null && ageMs < this.config.webhookSilenceMs) {
      status = 'online';
    } else if (activeShipments !== null && activeShipments === 0) {
      status = 'idle';
    } else if (activeShipments === null) {
      status = 'unknown';
    } else if (receptionAt === null) {
      status = 'waiting';
    } else {
      status = 'silent';
    }
    return {
      status,
      lastWebhookAt: receptionAt,
      ageSeconds: ageMs === null ? null : Math.floor(ageMs / 1000),
      evaluatedAt: now,
      silenceThresholdSeconds: Math.floor(this.config.webhookSilenceMs / 1000),
    };
  }
}
