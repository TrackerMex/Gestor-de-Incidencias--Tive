/** Errores del módulo dashboard (R6). El borde HTTP los traduce a `{code}` sin detalles. */
export class InvalidDashboardInputError extends Error {
  override name = 'InvalidDashboardInputError';
}

export class DashboardNotFoundError extends Error {
  override name = 'DashboardNotFoundError';
}

/** Vista `mine` sin sesión: el borde responde 401. */
export class DashboardUnauthorizedError extends Error {
  override name = 'DashboardUnauthorizedError';
}
