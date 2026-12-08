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

/** El 429 agotó los reintentos o su espera supera el presupuesto interactivo. */
export class TiveRateLimitError extends TiveApiError {
  override name = 'TiveRateLimitError';
  readonly retryAfterMs: number;

  constructor(message: string, status = 429, retryAfterMs = 1000) {
    super(message, status);
    this.retryAfterMs = retryAfterMs;
  }
}
