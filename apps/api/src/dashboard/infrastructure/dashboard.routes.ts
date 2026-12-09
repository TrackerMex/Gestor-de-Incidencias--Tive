import { Hono } from 'hono';
import type { ChangeFeed, DashboardReader } from '@/dashboard/domain/dashboard-ports.ts';
import type { AuthActor } from '@/auth/domain/auth-types.ts';
import type { SessionService, UserRepository } from '@/auth/domain/auth-ports.ts';
import {
  DashboardNotFoundError,
  DashboardUnauthorizedError,
  InvalidDashboardInputError,
} from '@/dashboard/domain/dashboard-errors.ts';
import { ListIncidents } from '@/dashboard/application/list-incidents.use-case.ts';
import { GetDashboardKpis } from '@/dashboard/application/get-dashboard-kpis.use-case.ts';
import { ListIncidentArrivals } from '@/dashboard/application/list-incident-arrivals.use-case.ts';
import { GetIncidentDetail } from '@/dashboard/application/get-incident-detail.use-case.ts';
import { GetIncidentTelemetry } from '@/dashboard/application/get-incident-telemetry.use-case.ts';

export interface DashboardRouteDeps {
  readonly reader: DashboardReader;
  readonly feed: ChangeFeed;
  /** Opcional: solo se usa para `view=mine` (sin sesión responde 401). */
  readonly sessions?: SessionService | undefined;
  readonly users?: UserRepository | undefined;
}

const HEARTBEAT_MS = 15_000;

/** Lee el actor de la cookie sin exigirlo (las lecturas son públicas). */
async function optionalActor(
  c: { req: { header(name: string): string | undefined } },
  deps: DashboardRouteDeps,
): Promise<AuthActor | null> {
  if (deps.sessions === undefined || deps.users === undefined) return null;
  const cookie = c.req.header('cookie') ?? '';
  const token = /(?:^|;\s*)tive_session=([^;]*)/.exec(cookie)?.[1];
  if (token === undefined || token === '') return null;
  let claims: { sub: string; role: string } | null;
  try {
    claims = deps.sessions.verify(token);
  } catch {
    return null;
  }
  if (claims === null) return null;
  try {
    const stored = await deps.users.findById(claims.sub);
    if (stored === null) return null;
    return { userId: stored.id, role: stored.role };
  } catch {
    return null;
  }
}

/** Rutas públicas de lectura del tablero (R2–R6, R9). Misma proyección con o sin sesión. */
export function createDashboardRoutes(deps: DashboardRouteDeps): Hono {
  const app = new Hono();
  const noStore = { 'Cache-Control': 'no-store' };

  app.get('/incidents', async (c) => {
    try {
      const actor = await optionalActor(c, deps);
      const page = await new ListIncidents(deps.reader).execute({
        status: c.req.query('status'),
        alertType: c.req.query('alertType'),
        severity: c.req.query('severity'),
        deviceId: c.req.query('deviceId'),
        shipmentId: c.req.query('shipmentId'),
        from: c.req.query('from'),
        to: c.req.query('to'),
        q: c.req.query('q'),
        view: c.req.query('view'),
        limit: c.req.query('limit'),
        cursor: c.req.query('cursor'),
        actorUserId: actor?.userId ?? null,
      });
      return c.json(page, 200, noStore);
    } catch (error) {
      if (error instanceof InvalidDashboardInputError) return c.json({ code: 'invalid_request' }, 400, noStore);
      if (error instanceof DashboardUnauthorizedError) return c.json({ code: 'unauthorized' }, 401, noStore);
      return c.json({ code: 'unavailable' }, 503, noStore);
    }
  });

  app.get('/kpis', async (c) => {
    try {
      const actor = await optionalActor(c, deps);
      const kpis = await new GetDashboardKpis(deps.reader).execute({
        status: c.req.query('status'),
        alertType: c.req.query('alertType'),
        severity: c.req.query('severity'),
        deviceId: c.req.query('deviceId'),
        shipmentId: c.req.query('shipmentId'),
        from: c.req.query('from'),
        to: c.req.query('to'),
        q: c.req.query('q'),
        view: c.req.query('view'),
        actorUserId: actor?.userId ?? null,
      });
      return c.json(kpis, 200, noStore);
    } catch (error) {
      if (error instanceof InvalidDashboardInputError) return c.json({ code: 'invalid_request' }, 400, noStore);
      if (error instanceof DashboardUnauthorizedError) return c.json({ code: 'unauthorized' }, 401, noStore);
      return c.json({ code: 'unavailable' }, 503, noStore);
    }
  });

  app.get('/incidents/:id', async (c) => {
    try {
      const detail = await new GetIncidentDetail(deps.reader).execute(c.req.param('id'));
      return c.json(detail, 200, noStore);
    } catch (error) {
      if (error instanceof InvalidDashboardInputError) return c.json({ code: 'invalid_request' }, 400, noStore);
      if (error instanceof DashboardNotFoundError) return c.json({ code: 'not_found' }, 404, noStore);
      return c.json({ code: 'unavailable' }, 503, noStore);
    }
  });

  app.get('/incidents/:id/telemetry', async (c) => {
    try {
      const telemetry = await new GetIncidentTelemetry(deps.reader).execute(
        c.req.param('id'),
        { from: c.req.query('from'), to: c.req.query('to') },
        new Date(),
      );
      return c.json(telemetry, 200, noStore);
    } catch (error) {
      if (error instanceof InvalidDashboardInputError) return c.json({ code: 'invalid_request' }, 400, noStore);
      if (error instanceof DashboardNotFoundError) return c.json({ code: 'not_found' }, 404, noStore);
      return c.json({ code: 'unavailable' }, 503, noStore);
    }
  });

  app.get('/incident-arrivals', async (c) => {
    try {
      const page = await new ListIncidentArrivals(deps.reader).execute({ after: c.req.query('after') ?? null });
      return c.json(page, 200, noStore);
    } catch (error) {
      if (error instanceof InvalidDashboardInputError) return c.json({ code: 'invalid_request' }, 400, noStore);
      return c.json({ code: 'unavailable' }, 503, noStore);
    }
  });

  app.get('/events', (c) => {
    if (!deps.feed.available) {
      return c.json({ code: 'unavailable' }, 503, noStore);
    }
    const encoder = new TextEncoder();
    let timer: ReturnType<typeof setInterval> | undefined;
    let unsubscribe: (() => void) | undefined;
    let done = false;
    const cleanup = (): void => {
      if (done) return;
      done = true;
      if (timer !== undefined) clearInterval(timer);
      unsubscribe?.();
    };
    const stream = new ReadableStream<Uint8Array>({
      start(controller) {
        const send = (chunk: string): void => {
          if (!done) controller.enqueue(encoder.encode(chunk));
        };
        unsubscribe = deps.feed.subscribe({
          onInvalidate: () => {
            send('event: invalidate\ndata: {}\n\n');
          },
          onClose: () => {
            cleanup();
            try {
              controller.close();
            } catch {
              // Ya cerrado por el cliente.
            }
          },
        });
        // `ready` se emite tras registrar la suscripción (R9).
        send('event: ready\ndata: {}\n\n');
        timer = setInterval(() => {
          send(': mantenimiento\n\n');
        }, HEARTBEAT_MS);
        c.req.raw.signal.addEventListener('abort', () => {
          cleanup();
        });
      },
      cancel() {
        cleanup();
      },
    });
    return new Response(stream, {
      headers: {
        'Content-Type': 'text/event-stream',
        'Cache-Control': 'no-store',
        Connection: 'keep-alive',
      },
    });
  });

  return app;
}

/** Degradación sin lector: las lecturas responden 503 sin tumbar el resto (R6). */
export function createDisabledDashboardRoutes(): Hono {
  const noStore = { 'Cache-Control': 'no-store' };
  return new Hono().all('/*', (c) => c.json({ code: 'unavailable' }, 503, noStore));
}
