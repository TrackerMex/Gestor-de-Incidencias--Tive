/** Códigos de validación permanente: van directos a `error`, sin reintentos (R8). */
export type WorkerReason = 'unknown-shape' | 'missing-device-id' | 'missing-alert-id' | 'invalid-is-closed';

/** Fallo permanente de validación: lleva código, nunca el payload (R8). */
export class WorkerError extends Error {
  override name = 'WorkerError';
  readonly reason: WorkerReason;

  constructor(reason: WorkerReason, detail?: string) {
    super(detail === undefined ? `evento inválido: ${reason}` : `evento inválido: ${reason} (${detail})`);
    this.reason = reason;
  }
}
