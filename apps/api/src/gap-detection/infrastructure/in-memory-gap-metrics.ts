import type { GapMetrics } from '@/gap-detection/domain/gap-ports.ts';
import type { GapAlarmKind, GapMotive, GapProposal } from '@/gap-detection/domain/gap-types.ts';

/** Entrada cerrada del registro de #8 (sin IDs, payloads ni secretos). */
export interface GapLogEntry {
  readonly category: 'alarm' | 'admission' | 'suppression';
  readonly at: string;
  readonly motive?: GapMotive;
  readonly scope?: 'full' | 'shipment';
  readonly result?: GapProposal['result'];
  readonly alarm?: GapAlarmKind;
  readonly cause?: string;
}

export interface GapMetricsSnapshot {
  readonly proposals: Record<string, number>;
  readonly receptionAgeMs: number | null;
  readonly activeShipments: number | null;
  readonly eligibleDevices: number;
  readonly alarms: Record<string, number>;
  readonly causes: Record<string, number>;
}

/**
 * Métricas en memoria con etiquetas cerradas (R11): conteos por motivo,
 * alcance y resultado, gauges sin convertir lo desconocido en cero y registro
 * de transiciones con categoría y hora. Nunca recibe IDs ni secretos.
 */
export class InMemoryGapMetrics implements GapMetrics {
  private readonly proposals = new Map<string, number>();
  private readonly alarms = new Map<string, number>();
  private readonly causes = new Map<string, number>();
  private receptionAgeMs: number | null = null;
  private activeShipments: number | null = null;
  private eligibleDevices = 0;
  private readonly log: (entry: GapLogEntry) => void;
  private readonly now: () => Date;

  constructor(deps: { log: (entry: GapLogEntry) => void; now?: () => Date }) {
    this.log = deps.log;
    this.now = deps.now ?? (() => new Date());
  }

  countProposal(motive: GapMotive, scope: 'full' | 'shipment', result: GapProposal['result']): void {
    const key = `${motive}|${scope}|${result}`;
    this.proposals.set(key, (this.proposals.get(key) ?? 0) + 1);
    if (result === 'accepted' || result === 'busy' || result === 'unavailable') {
      this.log({ category: 'admission', at: this.now().toISOString(), motive, scope, result });
    } else {
      this.log({ category: 'suppression', at: this.now().toISOString(), motive, scope, result });
    }
  }

  setReceptionAgeMs(ageMs: number | null): void {
    this.receptionAgeMs = ageMs;
  }

  setActiveShipments(count: number | null): void {
    this.activeShipments = count;
  }

  setEligibleDevices(count: number): void {
    this.eligibleDevices = count;
  }

  alarm(kind: GapAlarmKind): void {
    this.alarms.set(kind, (this.alarms.get(kind) ?? 0) + 1);
    this.log({ category: 'alarm', at: this.now().toISOString(), alarm: kind });
  }

  cause(kind: string): void {
    this.causes.set(kind, (this.causes.get(kind) ?? 0) + 1);
    this.log({ category: 'suppression', at: this.now().toISOString(), cause: kind });
  }

  snapshot(): GapMetricsSnapshot {
    return {
      proposals: Object.fromEntries(this.proposals),
      receptionAgeMs: this.receptionAgeMs,
      activeShipments: this.activeShipments,
      eligibleDevices: this.eligibleDevices,
      alarms: Object.fromEntries(this.alarms),
      causes: Object.fromEntries(this.causes),
    };
  }
}

/** Registro a stdout con campos cerrados: categoría, hora y agregados. */
export function createStdoutGapLogger(): (entry: GapLogEntry) => void {
  return (entry) => {
    process.stdout.write(`${JSON.stringify(entry)}\n`);
  };
}
