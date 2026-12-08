/** Errores del módulo analytics (R1). El borde HTTP los traduce a `{code}` sin detalles. */
export class InvalidAnalyticsInputError extends Error {
  override name = 'InvalidAnalyticsInputError';
}
