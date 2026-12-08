import { setTimeout as delay } from 'node:timers/promises';
import { loadTiveConfig, type TiveClientConfig } from '../config/config.ts';
import { HttpTiveApiClient } from '../tive-api/infrastructure/http-tive-api-client.ts';
import type { FetchFn } from '../tive-api/infrastructure/tive-transport.ts';

const api = 'https://api.tive.com/public/v3';
export const liveTiveConfig = (accountId: number): TiveClientConfig =>
  loadTiveConfig({ ...process.env, TIVE_API_BASE_URL: api, TIVE_ACCOUNT_ID: String(accountId) });

export interface ReadEvidence {
  route: string;
  status: number;
  body?: unknown;
}

function routeTemplate(path: string): string {
  return path
    .replace(/^\/public\/v3/, '')
    .replace(/^(\/Shipments\/)[^/]+/, '$1{shipmentId}')
    .replace(/^(\/Devices\/)[^/]+/, '$1{deviceId}');
}

export function makeReadOnlyTransport(fetcher: (url: string, init: RequestInit) => Promise<Response> = fetch, paceMs = 750) {
  const reads: ReadEvidence[] = [];
  let remaining = 30;
  let nextRequestAt = 0;
  const fetchFn: FetchFn = async (url, init) => {
    const target = new URL(url);
    const route = routeTemplate(target.pathname);
    const auth = target.pathname === '/public/v3/authenticate' && init.method === 'POST';
    const read = init.method === 'GET' && /^\/(Accounts|Devices(?:\/\{deviceId\}(?:\/alerts)?)?|Shipments(?:\/\{shipmentId\}(?:\/(?:trackerData|alerts))?)?)$/.test(route);
    if (target.origin !== new URL(api).origin || target.username || target.password
      || !target.pathname.startsWith('/public/v3/') || (!auth && !read) || remaining <= 0) {
      throw new Error('Solicitud fuera del alcance de la prueba');
    }
    remaining--;
    const scheduledAt = Math.max(Date.now(), nextRequestAt);
    nextRequestAt = scheduledAt + paceMs;
    if (scheduledAt > Date.now()) await delay(scheduledAt - Date.now(), undefined, { signal: init.signal });
    const page = !auth && target.searchParams.has('PageSize') && route !== '/Accounts';
    if (page) target.searchParams.set('PageSize', '5');
    const response = await fetcher(target.toString(), {
      ...init, redirect: 'error', signal: init.signal ?? AbortSignal.timeout(10_000),
    });
    if (auth || route === '/Accounts' || !response.ok) {
      reads.push({ route, status: response.status });
      return response;
    }
    const body: unknown = await response.clone().json();
    reads.push({ route, status: response.status, body });
    // La muestra conserva el JSON de la primera respuesta, incluido next.
    // El cliente de producción recibe solo esa página en la campaña local.
    if (page && body && typeof body === 'object' && !Array.isArray(body) && 'next' in body && body.next) {
      return Response.json({ ...body, next: null }, { status: response.status });
    }
    return response;
  };
  return { fetchFn, reads };
}

export async function discoverTestAccount(config: TiveClientConfig, fetchFn: FetchFn): Promise<number> {
  const accountFetch: FetchFn = async (url, init) => {
    const response = await fetchFn(url, init);
    if (new URL(url).pathname !== '/public/v3/Accounts' || !response.ok) return response;
    const page = await response.json() as { data?: Record<string, unknown>[] };
    if (!Array.isArray(page.data)) return Response.json(page, { status: response.status });
    // La respuesta real usa accountName. Adaptar solo la prueba de descubrimiento.
    const data = page.data.map((row) => ({ ...row, name: row.accountName ?? row.name }));
    return Response.json({ ...page, data }, { status: response.status });
  };
  const accounts = await new HttpTiveApiClient({ config, fetchFn: accountFetch }).listAccounts();
  const matches = accounts.filter((account) => account.name?.trim().toLowerCase() === 'test');
  const id = matches[0]?.accountId;
  if (matches.length !== 1 || id === undefined || !Number.isInteger(id) || id <= 0 || id > 2_147_483_647) {
    throw new Error('No se encontró una cuenta Test inequívoca');
  }
  return id;
}
