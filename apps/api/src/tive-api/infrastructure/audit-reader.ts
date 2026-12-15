import { createHash } from 'node:crypto';
import type { AuditReader, ReadResult, Row } from '@/tive-api/domain/audit-contract.ts';
import { TiveApiError, TiveAuthError, TiveRateLimitError } from '@/tive-api/domain/tive-errors.ts';
import { TiveRateLimiter } from './tive-rate-limiter.ts';
import { performTiveRequest } from './tive-request.ts';
import { TiveTokenProvider } from './tive-token-provider.ts';
import { defaultFetch, systemClock, type FetchFn, type TiveClock } from './tive-transport.ts';

const baseUrl = 'https://api.tive.com/public/v3';
export const AUDIT_LIMITS = {
  pageSize: 50,
  maxPages: 100,
  readMs: 90_000,
  timeoutMs: 10_000,
  requestsPerMinute: 100,
  alertHours: 24,
} as const;

interface Options {
  clientId: string;
  clientSecret: string;
  fetchFn?: FetchFn;
  clock?: TiveClock;
}

function route(path: string, account?: string) {
  if (path === '/Accounts' && account === undefined) return { path, template: path, collection: true };
  if (!account || !/^[1-9]\d*$/.test(account) || Number(account) > 2147483647) return;
  const match = /^\/(Devices|Shipments|AlertPresets)(?:\/([\w.!~*'()%-]+)(\/[Aa]lerts)?)?$/.exec(path);
  if (!match) return;
  const [, resource, id, alerts] = match;
  if (!id) return { path, template: path, collection: true };
  if (alerts && resource === 'AlertPresets') return;
  // Impide segmentos relativos y separadores ocultos, incluso con doble codificación.
  if (id === '.' || id === '..' || /%(?![0-9a-f]{2})|%(?:2e|2f|5c|25|0\w|1\w|7f)/i.test(id)) return;
  const suffix = alerts ? '/alerts' : '';
  return {
    path: '/' + resource + '/' + id + suffix,
    template: '/' + resource + '/{id}' + suffix,
    collection: !!alerts,
  };
}

function errorCode(error: unknown) {
  if (error instanceof TiveAuthError) return 'auth_failed';
  if (error instanceof TiveApiError && error.status) return 'http_' + error.status;
  return 'read_failed';
}

function isRow(value: unknown): value is Row {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

// Nunca seguir next. Su mera presencia indica que quedan páginas en la misma colección.
async function collect(url: URL, get: (url: URL) => Promise<unknown>, result: ReadResult) {
  const seen = new Set<string>();
  let expected: number | undefined;
  for (let page = 1; page <= AUDIT_LIMITS.maxPages; page++) {
    url.searchParams.set('PageNumber', String(page));
    url.searchParams.set('PageSize', String(AUDIT_LIMITS.pageSize));
    const body = await get(url);
    if (!isRow(body) || !Array.isArray(body.data)) return 'invalid_page';
    const { data, totalRecords, pageNumber, next } = body;
    if (pageNumber !== undefined && pageNumber !== page) return 'invalid_page';
    const fingerprint = createHash('sha256').update(JSON.stringify(data)).digest('hex');
    if (seen.has(fingerprint)) return 'repeated_page';
    seen.add(fingerprint);
    const rows = data.filter(isRow);
    result.rows.push(...rows);
    if (rows.length !== data.length) return 'invalid_page';
    if (totalRecords !== undefined) {
      if (typeof totalRecords !== 'number' || !Number.isSafeInteger(totalRecords)) return 'invalid_page';
      if (expected !== undefined && expected !== totalRecords) return 'unstable_total';
      expected = totalRecords;
    }
    if (expected !== undefined && expected < result.rows.length) return 'invalid_page';
    if (next != null && typeof next !== 'string') return 'invalid_page';
    const more = next || (expected !== undefined && expected > result.rows.length);
    if (!more) return;
    if (data.length === 0) return 'invalid_page';
  }
  return 'page_limit';
}

export function createAuditReader({
  clientId,
  clientSecret,
  fetchFn = defaultFetch,
  clock = systemClock,
}: Options): AuditReader {
  const provider = new TiveTokenProvider({
    baseUrl,
    clientId,
    clientSecret,
    clock,
    refreshMarginS: 60,
    fetchFn: (url, init) =>
      fetchFn(url, { ...init, redirect: 'error', signal: AbortSignal.timeout(AUDIT_LIMITS.timeoutMs) }),
  });
  const limiter = new TiveRateLimiter(clock, AUDIT_LIMITS.requestsPerMinute);
  // La supervisión comparte el lector entre sesiones. Conservar la pausa de
  // una ruta saturada, sin bloquear otras cuentas o recursos independientes.
  const pauses = new Map<string, number>();
  return {
    async read(path, account, endMs, valid) {
      const target = route(path, account);
      if (!target) return { rows: [], errors: ['invalid_route'], requests: 0 };
      const result: ReadResult = { rows: [], errors: [], requests: 0 };
      const start = clock.now();
      const key = target.template + ' ' + (account ?? '');
      const resume = pauses.get(key);
      if (resume !== undefined) {
        if (resume > start) return { ...result, errors: ['http_429'], retryAt: resume };
        pauses.delete(key);
      }
      const canceled = new AbortController();
      const control = {
        signal: AbortSignal.any([canceled.signal, AbortSignal.timeout(AUDIT_LIMITS.readMs)]),
        remainingMs: () => AUDIT_LIMITS.readMs - (clock.now() - start),
      };
      const get = async (url: URL) => {
        const response = await performTiveRequest(
          {
            provider,
            limiter,
            clock,
            accountId: account === undefined ? null : Number(account),
            timeoutMs: AUDIT_LIMITS.timeoutMs,
            retryAfterCapMs: endMs === undefined ? AUDIT_LIMITS.readMs : 8e15,
            fetchFn: async (requestUrl, init) => {
              // También antes de una página nueva, una espera del limitador o un reintento.
              if (valid && !(await valid().catch(() => false))) {
                canceled.abort();
                throw new Error('canceled');
              }
              result.requests++;
              return fetchFn(requestUrl, { ...init, redirect: 'error' });
            },
          },
          { method: 'GET', url: url.href, routeTemplate: target.template, control },
        );
        if (!response.ok) throw new TiveApiError('unexpected_status', response.status);
        return (await response.json()) as unknown;
      };
      try {
        const url = new URL(baseUrl + target.path);
        if (target.template.endsWith('/alerts')) {
          const end = endMs ?? start;
          url.searchParams.set('Start', new Date(end - AUDIT_LIMITS.alertHours * 3600000).toISOString());
          url.searchParams.set('End', new Date(end).toISOString());
        }
        if (target.collection) {
          const error = await collect(url, get, result);
          if (error) result.errors.push(error);
        } else {
          const body = await get(url);
          if (isRow(body)) result.rows.push(body);
          else result.errors.push('invalid_detail');
        }
      } catch (error) {
        if (error instanceof TiveRateLimitError && endMs !== undefined) {
          result.retryAt = Math.max(pauses.get(key) ?? 0, clock.now() + error.retryAfterMs);
          pauses.set(key, result.retryAt);
        }
        result.errors.push(errorCode(error));
      }
      return result;
    },
  };
}
