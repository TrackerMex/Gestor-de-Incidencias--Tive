import { randomUUID } from 'node:crypto';
import type { TiveApiClient } from '@/tive-api/domain/tive-api-client.ts';
import type {
  ReconciliationLock,
  ReconciliationRoundRunner,
  ReconciliationTrigger,
} from '@/reconciliation/domain/reconciliation-ports.ts';
import type {
  ReconciliationTriggerInput,
  ReconciliationTriggerResult,
} from '@/reconciliation/domain/reconciliation-types.ts';

export interface ReconciliationTriggerDeps {
  /** `RECONCILIATION_ENABLED` (R6): desactivado responde `unavailable`. */
  readonly enabled: boolean;
  /** Instancia compartida de #5; ausente (sin credenciales) responde `unavailable`. */
  readonly tive: TiveApiClient | null;
  readonly lock: ReconciliationLock;
  readonly rounds: ReconciliationRoundRunner;
  readonly now?: () => Date;
  readonly newId?: () => string;
}

/**
 * Puerta compartida con #8 (R1): `accepted` toma el candado y lanza la ronda
 * en segundo plano, `busy` si hay una ronda en curso, `unavailable` si la
 * conciliación está desactivada o faltan credenciales de Tive. El candado se
 * libera en `finally` al terminar o fallar la ronda; nunca se llama a Tive
 * ni se toca `sync_checkpoints` en los rechazos.
 */
export class ReconciliationTriggerService implements ReconciliationTrigger {
  private readonly enabled: boolean;
  private readonly tive: TiveApiClient | null;
  private readonly lock: ReconciliationLock;
  private readonly rounds: ReconciliationRoundRunner;
  private readonly now: () => Date;
  private readonly newId: () => string;
  private active = 0;

  constructor(deps: ReconciliationTriggerDeps) {
    this.enabled = deps.enabled;
    this.tive = deps.tive;
    this.lock = deps.lock;
    this.rounds = deps.rounds;
    this.now = deps.now ?? (() => new Date());
    this.newId = deps.newId ?? randomUUID;
  }

  /** Rondas en curso lanzadas por esta puerta (para `GET /status`). */
  isRunning(): boolean {
    return this.active > 0;
  }

  async requestRun(input: ReconciliationTriggerInput): Promise<ReconciliationTriggerResult> {
    if (!this.enabled || this.tive === null) return { status: 'unavailable' };
    const held = await this.lock.tryAcquire();
    if (!held) return { status: 'busy' };
    const runId = this.newId();
    const startedAt = this.now();
    this.active += 1;
    void this.rounds
      .run({ scope: input.scope, reason: input.reason, runId, startedAt, now: this.now() })
      .finally(() => {
        this.active -= 1;
        this.lock.release().catch(() => {});
      });
    return { status: 'accepted', runId, startedAt };
  }
}
