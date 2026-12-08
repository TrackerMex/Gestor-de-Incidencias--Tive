/** Errores del módulo de acciones humanas. El borde HTTP los traduce a códigos sin detalles. */
export class InvalidOperatorInputError extends Error {
  override name = 'InvalidOperatorInputError';
}

export class OperatorNotFoundError extends Error {
  override name = 'OperatorNotFoundError';
}

/** Conflicto con el estado vigente: lleva el estado actual para informar al operador. */
export class OperatorConflictError extends Error {
  override name = 'OperatorConflictError';
  readonly currentStatus: string;

  constructor(currentStatus: string) {
    super('conflicto con el estado vigente');
    this.currentStatus = currentStatus;
  }
}

/** Sin permiso para la acción (solo `admin` reprograma, R16). */
export class OperatorForbiddenError extends Error {
  override name = 'OperatorForbiddenError';
}
