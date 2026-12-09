import type { FetchFn } from '@/tive-api/infrastructure/tive-transport.ts';
import type { TiveRequestBudget } from '@/reconciliation/domain/reading-location-backfill.ts';

/** Petición que el transporte del relleno no despacha (ruta no permitida o tope alcanzado). */
export class GuardedTiveFetchError extends Error {
  override name = 'GuardedTiveFetchError';
}

export interface GuardedTiveFetchOptions {
  /** Base de la API (`TIVE_API_BASE_URL`): fija el origen y el prefijo de las rutas permitidas. */
  readonly baseUrl: string;
  /** Tope de peticiones despachadas (`--max-requests`). */
  readonly maxRequests: number;
  readonly fetchFn: FetchFn;
}

/**
 * Transporte del relleno de ubicaciones (#24, R12). Envuelve al `fetch` real y solo despacha
 * `POST {base}/authenticate` y `GET {base}/Shipments/{shipmentId}/trackerData`, sin redirecciones.
 * Cuenta cada despacho (token y reintentos incluidos) y, al llegar al tope, no despacha ninguno más.
 * Una ruta no permitida se rechaza sin despacharla y bloquea el resto de la ejecución.
 */
export class GuardedTiveFetch implements TiveRequestBudget {
  private readonly origin: string;
  private readonly basePath: string;
  private readonly maxRequests: number;
  private readonly fetchFn: FetchFn;
  private dispatched = 0;
  private refused = 0;
  private readonly statuses = new Map<string, number>();

  constructor(options: GuardedTiveFetchOptions) {
    const base = new URL(options.baseUrl);
    this.origin = base.origin;
    this.basePath = base.pathname.replace(/\/+$/, '');
    this.maxRequests = options.maxRequests;
    this.fetchFn = options.fetchFn;
  }

  /** Ruta parametrizada de una petición permitida, o `null`. */
  private routeOf(url: string, method: string): string | null {
    let target: URL;
    try {
      target = new URL(url);
    } catch {
      return null;
    }
    if (target.origin !== this.origin || !target.pathname.startsWith(`${this.basePath}/`)) return null;
    const path = target.pathname.slice(this.basePath.length);
    if (method === 'POST' && path === '/authenticate') return 'POST /authenticate';
    if (method === 'GET' && /^\/Shipments\/[^/]+\/trackerData$/.test(path)) {
      return 'GET /Shipments/{shipmentId}/trackerData';
    }
    return null;
  }

  readonly fetch: FetchFn = async (url, init) => {
    const route = this.routeOf(url, init.method);
    if (route === null) {
      this.refused += 1;
      throw new GuardedTiveFetchError('petición a Tive no permitida en el relleno');
    }
    if (this.remaining() <= 0) throw new GuardedTiveFetchError('tope de peticiones a Tive alcanzado');
    this.dispatched += 1;
    const res = await this.fetchFn(url, { ...init, redirect: 'error' });
    const key = `${route} ${res.status}`;
    this.statuses.set(key, (this.statuses.get(key) ?? 0) + 1);
    return res;
  };

  used(): number {
    return this.dispatched;
  }

  remaining(): number {
    return this.refused > 0 ? 0 : Math.max(0, this.maxRequests - this.dispatched);
  }

  /** Peticiones no permitidas que se intentaron (ninguna se despachó). */
  rejected(): number {
    return this.refused;
  }

  /** Respuestas por ruta parametrizada y código HTTP, sin IDs ni datos de Tive. */
  httpStatuses(): Record<string, number> {
    return Object.fromEntries(this.statuses);
  }
}
