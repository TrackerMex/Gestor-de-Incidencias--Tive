/** Errores tipados del cliente de Tive (sin secretos en los mensajes). */
export class TiveApiError extends Error {
  override name = 'TiveApiError';
  readonly status: number | undefined;

  constructor(message: string, status?: number) {
    super(message);
    this.status = status;
  }
}

/** Credenciales inválidas o sesión rechazada dos veces (sin reintento). */
export class TiveAuthError extends TiveApiError {
  override name = 'TiveAuthError';
}

/** Límite 429 agotado tras los 3 reintentos. */
export class TiveRateLimitError extends TiveApiError {
  override name = 'TiveRateLimitError';
}
