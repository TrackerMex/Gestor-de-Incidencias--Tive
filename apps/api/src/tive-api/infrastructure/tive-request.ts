import { TiveApiError, TiveAuthError, TiveRateLimitError } from '@/tive-api/domain/tive-errors.ts';
import type { TiveReadControl } from '@/tive-api/domain/tive-api-client.ts';
import { withAbort, type FetchFn, type TiveClock } from './tive-transport.ts';
import type { TiveRateLimiter } from './tive-rate-limiter.ts';

/** Fuente de tokens con renovación (el proveedor real o un doble de test). */
export interface TokenSource {
  getToken(): Promise<string>;
  invalidate(): void;
}

export interface TiveRequestDeps {
  readonly provider: TokenSource;
  readonly limiter: TiveRateLimiter;
  readonly fetchFn: FetchFn;
  readonly clock: TiveClock;
  /** Cuenta para `x-tive-account-id`; `null` la omite (solo `GET /Accounts`). */
  readonly accountId: number | null;
  readonly timeoutMs: number;
  readonly retryAfterCapMs: number;
}

export interface TiveRequestInput {
  readonly method: 'GET' | 'PUT' | 'POST';
  /** Plantilla de ruta para la clave del limitador (p. ej. `/Shipments/{id}/trackerData`). */
  readonly routeTemplate: string;
  readonly url: string;
  readonly body?: string | undefined;
  readonly headers?: Record<string, string> | undefined;
  readonly control?: TiveReadControl | undefined;
}

const MAX_RETRIES = 3;
const BACKOFF_BASE_MS = 500;

/** `Retry-After` tolerante: segundos o HTTP-date, acotado; si falta o es inválido, `fallbackMs`. */
const parseRetryAfterMs = (value: string | null, nowMs: number, capMs: number, fallbackMs: number): number => {
  if (value === null) return fallbackMs;
  const text = value.trim();
  if (/^\d+(\.\d+)?$/.test(text)) {
    return Math.min(Number(text) * 1000, capMs);
  }
  const dateMs = Date.parse(text);
  if (!Number.isNaN(dateMs)) {
    return Math.min(Math.max(dateMs - nowMs, 0), capMs);
  }
  return fallbackMs;
};

const backoffMs = (retryIndex: number): number => BACKOFF_BASE_MS * 2 ** retryIndex;

/**
 * Ejecuta una petición con cabeceras, timeout, límite preventivo y reintentos
 * (R4, R7, R8): `401` invalida el token, renueva y reintenta una sola vez;
 * `429` espera `Retry-After` (máx. 3 reintentos); `5xx`/red/timeout con
 * backoff exponencial (máx. 3 reintentos); otros `4xx` no reintentan.
 * Nunca incluye secretos en los errores.
 */
export async function performTiveRequest(deps: TiveRequestDeps, input: TiveRequestInput): Promise<Response> {
  const key = `${input.method} ${input.routeTemplate} ${deps.accountId ?? ''}`;
  const signal = input.control?.signal;
  const sleep = (ms: number): Promise<void> => withAbort(signal, () => deps.clock.sleep(ms, signal));
  let token: string;
  try {
    token = await withAbort(signal, () => deps.provider.getToken());
  } catch (error) {
    signal?.throwIfAborted();
    if (
      error instanceof TiveAuthError ||
      (input.control !== undefined && error instanceof TiveApiError && error.status === 403)
    )
      throw error;
    throw new TiveApiError('tive request failed: cannot authenticate');
  }
  let retried401 = false;
  for (let retry = 0; ; retry += 1) {
    await deps.limiter.waitForSlot(key, signal);
    signal?.throwIfAborted();
    const headers: Record<string, string> = { ...input.headers };
    headers['authorization'] = `Bearer ${token}`;
    if (deps.accountId !== null) headers['x-tive-account-id'] = String(deps.accountId);
    let res: Response;
    try {
      const timeout = AbortSignal.timeout(deps.timeoutMs);
      const attempt = signal === undefined ? timeout : AbortSignal.any([timeout, signal]);
      res = await withAbort(attempt, () =>
        deps.fetchFn(input.url, {
          method: input.method,
          headers,
          body: input.body,
          signal: attempt,
        }),
      );
    } catch {
      signal?.throwIfAborted();
      if (retry >= MAX_RETRIES)
        throw new TiveApiError(`tive request failed: ${input.method} ${input.routeTemplate} (network error)`);
      await sleep(backoffMs(retry));
      continue;
    }
    if (res.status === 401 && !retried401) {
      retried401 = true;
      deps.provider.invalidate();
      try {
        token = await withAbort(signal, () => deps.provider.getToken());
      } catch (error) {
        signal?.throwIfAborted();
        if (
          error instanceof TiveAuthError ||
          (input.control !== undefined && error instanceof TiveApiError && error.status === 403)
        )
          throw error;
        throw new TiveApiError('tive request failed: cannot authenticate');
      }
      continue;
    }
    if (res.status === 401) {
      throw new TiveAuthError(`tive request failed: ${input.method} ${input.routeTemplate} (unauthorized)`);
    }
    if (res.status === 429) {
      const waitMs = parseRetryAfterMs(
        res.headers.get('retry-after'),
        deps.clock.now(),
        deps.retryAfterCapMs,
        backoffMs(retry),
      );
      if (retry >= MAX_RETRIES || (input.control !== undefined && waitMs >= input.control.remainingMs())) {
        throw new TiveRateLimitError(
          `tive request failed: ${input.method} ${input.routeTemplate} (rate limited)`,
          429,
          waitMs,
        );
      }
      await sleep(waitMs);
      continue;
    }
    if (res.status >= 500) {
      if (retry >= MAX_RETRIES) {
        throw new TiveApiError(
          `tive request failed: ${input.method} ${input.routeTemplate} (status ${res.status})`,
          res.status,
        );
      }
      await sleep(backoffMs(retry));
      continue;
    }
    if (res.status >= 400) {
      throw new TiveApiError(
        `tive request failed: ${input.method} ${input.routeTemplate} (status ${res.status})`,
        res.status,
      );
    }
    return res;
  }
}
