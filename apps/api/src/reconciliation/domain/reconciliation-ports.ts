import type {
  ActiveShipmentSnapshot,
  ReconciliationLastRun,
  ReconciliationRoundResult,
  ReconciliationScope,
  ReconciliationTriggerInput,
  ReconciliationTriggerResult,
  ShipmentCheckpointState,
} from './reconciliation-types.ts';

/** Exclusión mutua entre rondas (R1): advisory lock de Postgres. */
export interface ReconciliationLock {
  tryAcquire(): Promise<boolean>;
  release(): Promise<void>;
}

/** Entrada del caso de uso de ronda (el trigger aporta `runId` y `startedAt`). */
export interface ReconciliationRoundInput {
  readonly scope: ReconciliationScope;
  readonly reason: ReconciliationTriggerInput['reason'];
  readonly runId: string;
  readonly startedAt: Date;
  readonly now: Date;
}

/** Ejecutor de rondas que el trigger lanza en segundo plano. */
export interface ReconciliationRoundRunner {
  run(input: ReconciliationRoundInput): Promise<ReconciliationRoundResult>;
}

/** Puerta compartida con #8 (`gap-detection`): admite, rechaza u omite rondas. */
export interface ReconciliationTrigger {
  requestRun(input: ReconciliationTriggerInput): Promise<ReconciliationTriggerResult>;
}

/** Checkpoints por envío y resumen de última ronda sobre `sync_checkpoints` (R5, R7). */
export interface CheckpointStore {
  getShipmentState(shipmentId: string): Promise<ShipmentCheckpointState | null>;
  listShipmentStates(): Promise<readonly ShipmentCheckpointState[]>;
  /** Éxito: avanza el cursor a `roundStartedAt`, pone fallos a cero y des aparta. */
  saveShipmentSuccess(shipmentId: string, cursorAt: Date): Promise<void>;
  /** Fallo parcial: conserva el cursor, suma un fallo y aparta al alcanzar el tope. */
  saveShipmentFailure(shipmentId: string, attemptedAt: Date, maxFailures: number): Promise<ShipmentCheckpointState>;
  /** R3: marca la consulta final como hecha para no volver a consultar. */
  markShipmentClosed(shipmentId: string): Promise<void>;
}

/** Resumen de la última ronda (`key = 'reconciliation:last_run'`, R7). */
export interface ReconciliationStatusStore {
  getLastRun(): Promise<ReconciliationLastRun | null>;
  saveLastRun(run: ReconciliationLastRun): Promise<void>;
}

/** Instantánea de envíos activos para #8: la escribe #7, la lee `gap-detection` (R10). */
export interface ActiveShipmentContextStore {
  saveSnapshot(snapshot: ActiveShipmentSnapshot): Promise<void>;
  loadSnapshot(): Promise<ActiveShipmentSnapshot | null>;
}

/** Lector local de la proyección para #8 (misma fila; la escritura es de #7). */
export type ActiveShipmentContextReader = Pick<ActiveShipmentContextStore, 'loadSnapshot'>;
