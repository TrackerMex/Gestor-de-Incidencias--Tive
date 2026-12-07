/** Errores del módulo dashboard (R6). El borde HTTP los traduce a `{code}` sin detalles. */
export class InvalidDashboardInputError extends Error {
  override name = 'InvalidDashboardInputError';
}

export class DashboardNotFoundError extends Error {
  override name = 'DashboardNotFoundError';
}
