import { createHash, randomUUID } from 'node:crypto';
import { Hono } from 'hono';
import { getCookie } from 'hono/cookie';
import { hasPermission } from '@/auth/application/permissions.ts';
import {
  requireAuth,
  requirePermission,
  SESSION_COOKIE,
  type RequireAuthDeps,
  type AuthContext,
} from '@/auth/infrastructure/auth.middleware.ts';
import type { AuditReader } from '@/tive-api/domain/audit-contract.ts';
import { execute, waiting, type Execution, type Selection } from '@/tive-supervision/application/run.ts';

interface State {
  accounts: Map<string, { name: string; id: string }>;
  expires: number;
  job?: Execution;
  timer?: NodeJS.Timeout;
}
const lifetime = 15 * 60 * 1000;
const digest = (token: string) => createHash('sha256').update(token).digest('hex');
type Variables = AuthContext & { scope: State; valid: () => Promise<boolean> };

export function createSupervisionRoutes(auth?: RequireAuthDeps, reader?: AuditReader, now = Date.now) {
  const states = new Map<string, State>();
  function forget(id: string) {
    clearTimeout(states.get(id)?.timer);
    states.delete(id);
  }
  function schedule(id: string, state: State) {
    clearTimeout(state.timer);
    state.expires = now() + lifetime;
    state.timer = setTimeout(() => {
      if (states.get(id) === state) forget(id);
    }, lifetime).unref();
  }
  const routes = Object.assign(new Hono<{ Variables: Variables }>(), {
    clearSession(token: string) {
      forget(digest(token));
    },
  });
  routes.use('*', async (c, next) => {
    c.header('Cache-Control', 'no-store');
    const token = getCookie(c, SESSION_COOKIE);
    await next();
    const role = c.get('authActor')?.role ?? null;
    if (token && (!hasPermission(role, 'audit:read') || !hasPermission(role, 'tive:read'))) forget(digest(token));
  });
  if (!auth) {
    routes.all('*', (c) => c.json({ error: 'unavailable' }, 503));
    return routes;
  }
  routes.use('*', requireAuth(auth), requirePermission('audit:read'), requirePermission('tive:read'));
  routes.use('*', async (c, next) => {
    if (!reader) return c.json({ error: 'unavailable' }, 503);
    if (c.req.method === 'POST') {
      const origin = c.req.header('origin');
      const site = c.req.header('sec-fetch-site');
      const parsed = origin ? URL.parse(origin) : null;
      if (
        (site && site !== 'same-origin') ||
        (origin &&
          origin !== new URL(c.req.url).origin &&
          !(site === 'same-origin' && parsed?.host === new URL(c.req.url).host))
      )
        return c.json({ error: 'forbidden' }, 403);
      if (c.req.header('content-type')?.split(';')[0]?.trim() !== 'application/json')
        return c.json({ error: 'invalid_request' }, 400);
    }
    const token = getCookie(c, SESSION_COOKIE)!;
    const id = digest(token);
    let state = states.get(id);
    if (state && now() >= state.expires) {
      forget(id);
      state = undefined;
    }
    if (!state) {
      state = { accounts: new Map(), expires: 0 };
      states.set(id, state);
      schedule(id, state);
    }
    const scope = state;
    c.set('scope', scope);
    c.set('valid', async () => {
      if (states.get(id) !== scope) return false;
      try {
        const claims = auth.sessions.verify(token);
        const user = claims && (await auth.users.findById(claims.sub));
        if (user && hasPermission(user.role, 'audit:read') && hasPermission(user.role, 'tive:read'))
          return states.get(id) === scope;
      } catch {
        /* Fail closed if the permissions cannot be refreshed. */
      }
      if (states.get(id) === scope) forget(id);
      return false;
    });
    await next();
  });

  routes.get('/accounts', async (c) => {
    const scope = c.get('scope');
    const valid = c.get('valid');
    const listing = await reader!.read('/Accounts', undefined, now(), valid).catch(() => null);
    if (!(await valid())) return c.json({ error: 'forbidden' }, 403);
    if (listing?.retryAt) {
      c.header('Retry-After', String(Math.max(1, Math.ceil((listing.retryAt - now()) / 1000))));
      return c.json({ error: 'limited' }, 429);
    }
    if (!listing || listing.errors.length) return c.json({ error: 'provider' }, 502);
    const previous = new Map([...scope.accounts].map(([key, a]) => [a.id, key]));
    const accounts: State['accounts'] = new Map();
    for (const row of listing.rows) {
      const id = String(row.accountId ?? row.id);
      if (!/^[1-9]\d*$/.test(id) || Number(id) > 2147483647 || row.disabled === true) continue;
      const key = previous.get(id) ?? randomUUID();
      previous.set(id, key);
      const name = row.accountName ?? row.name;
      accounts.set(key, { id, name: typeof name === 'string' && name.trim() ? name : 'Cuenta ' + (accounts.size + 1) });
    }
    if (scope.job?.view.results.some((item) => !accounts.has(item.key))) {
      scope.job = undefined;
      schedule(digest(getCookie(c, SESSION_COOKIE)!), scope);
    }
    scope.accounts = accounts;
    return c.json({
      accounts: [...accounts].map(([key, { name }]) => ({ key, name })),
      current: scope.job?.view ?? null,
    });
  });
  routes.get('/runs/:id', (c) => {
    const job = c.get('scope').job;
    if (!job || job.view.id !== c.req.param('id')) return c.json({ error: 'expired' }, 404);
    return c.json(job.view);
  });
  routes.post('/runs/:id?', async (c) => {
    const scope = c.get('scope');
    const body = await c.req.json().catch(() => null);
    if (!body || typeof body !== 'object') return c.json({ error: 'invalid_request' }, 400);
    const prior = scope.job;
    const runId = c.req.param('id');
    if (runId && prior?.view.id !== runId) return c.json({ error: 'expired' }, 404);
    if (prior?.view.running) return c.json({ error: 'busy' }, 409);
    const at = now();
    const keys = runId ? [body.key] : body.keys;
    if (!Array.isArray(keys) || !keys.length || keys.some((k) => typeof k !== 'string' || !scope.accounts.has(k)))
      return c.json({ error: 'invalid_request' }, 400);
    const selection: Selection[] = [...new Set<string>(keys)].map((key) => ({
      key,
      accountId: scope.accounts.get(key)!.id,
    }));
    let job: Execution;
    if (runId && prior) {
      const row = prior.view.results.find((r) => r.key === body.key);
      if (!row || !['continue', 'retry'].includes(body.action) || (body.action === 'continue' && !row.more))
        return c.json({ error: 'invalid_request' }, 400);
      if (row.retryAt && row.retryAt > at) {
        c.header('Retry-After', String(Math.ceil((row.retryAt - at) / 1000)));
        return c.json({ error: 'limited' }, 429);
      }
      if (body.action === 'retry') prior.checkpoints.delete(row.key);
      Object.assign(row, waiting(row.key, at, row.lastSuccess));
      job = prior;
      job.view.running = true;
    } else {
      const results = selection.map(({ key }) =>
        waiting(key, at, prior?.view.results.find((r) => r.key === key)?.lastSuccess),
      );
      job = { view: { id: randomUUID(), endMs: at, running: true, results }, checkpoints: new Map() };
      scope.job = job;
    }
    const sessionId = digest(getCookie(c, SESSION_COOKIE)!);
    clearTimeout(scope.timer);
    scope.expires = Infinity;
    const valid = c.get('valid');
    void execute(job, selection, reader!, async () => scope.job === job && (await valid()), now)
      .catch(() => {
        if (states.get(sessionId) === scope) forget(sessionId);
      })
      .finally(() => {
        if (states.get(sessionId) === scope && scope.job === job) schedule(sessionId, scope);
      });
    return c.json(job.view, 202);
  });
  return routes;
}
