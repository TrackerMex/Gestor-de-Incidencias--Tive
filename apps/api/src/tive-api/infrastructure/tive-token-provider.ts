import { TiveApiError, TiveAuthError } from '@/tive-api/domain/tive-errors.ts';
import type { FetchFn, TiveClock } from './tive-transport.ts';

export interface TokenProviderDeps {
  readonly baseUrl: string;
  readonly clientId: string;
  readonly clientSecret: string;
  /** Segundos antes del vencimiento en que se renueva el token. */
  readonly refreshMarginS: number;
  readonly fetchFn: FetchFn;
  readonly clock: TiveClock;
}

interface CachedToken {
  readonly token: string;
  readonly expiresAtMs: number;
}

/**
 * Gestiona el token OAuth2 `client_credentials` (R2–R4): caché con renovación
 * preventiva y una sola petición `POST /authenticate` compartida aunque haya
 * llamadas concurrentes (single-flight). Nunca incluye secretos en errores.
 */
export class TiveTokenProvider {
  private cached: CachedToken | null = null;
  private inFlight: Promise<string> | null = null;
  private readonly deps: TokenProviderDeps;

  constructor(deps: TokenProviderDeps) {
    this.deps = deps;
  }

  async getToken(): Promise<string> {
    const now = this.deps.clock.now();
    const cached = this.cached;
    if (cached !== null && now < cached.expiresAtMs - this.deps.refreshMarginS * 1000) {
      return cached.token;
    }
    if (this.inFlight === null) {
      this.inFlight = this.fetchToken().finally(() => {
        this.inFlight = null;
      });
    }
    return this.inFlight;
  }

  /** Olvida el token cacheado (p. ej. tras un 401); la próxima llamada renueva. */
  invalidate(): void {
    this.cached = null;
  }

  private async fetchToken(): Promise<string> {
    const startedAtMs = this.deps.clock.now();
    const form = new FormData();
    form.append('client_id', this.deps.clientId);
    form.append('client_secret', this.deps.clientSecret);
    form.append('grant_type', 'client_credentials');
    let res: Response;
    try {
      res = await this.deps.fetchFn(`${this.deps.baseUrl}/authenticate`, {
        method: 'POST',
        headers: {},
        body: form,
      });
    } catch {
      throw new TiveApiError('tive authenticate failed: network error');
    }
    if (res.status === 401) {
      throw new TiveAuthError('tive authenticate failed: unauthorized');
    }
    if (res.status < 200 || res.status >= 300) {
      throw new TiveApiError(`tive authenticate failed: status ${res.status}`, res.status);
    }
    let body: unknown;
    try {
      body = (await res.json()) as unknown;
    } catch {
      throw new TiveApiError('tive authenticate failed: invalid JSON');
    }
    const record = body as Record<string, unknown>;
    const token = record['access_token'];
    const expiresIn = record['expires_in'];
    const expiresInS = typeof expiresIn === 'number' ? expiresIn : Number(expiresIn);
    if (typeof token !== 'string' || token === '' || !Number.isFinite(expiresInS) || expiresInS <= 0) {
      throw new TiveApiError('tive authenticate failed: malformed response');
    }
    this.cached = { token, expiresAtMs: startedAtMs + expiresInS * 1000 };
    return token;
  }
}
