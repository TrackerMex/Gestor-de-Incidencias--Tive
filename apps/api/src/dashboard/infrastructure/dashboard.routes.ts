import { Hono } from 'hono';
import type { ChangeFeed, DashboardReader } from '../domain/dashboard-ports.ts';
import { DashboardNotFoundError, InvalidDashboardInputError } from '../domain/dashboard-errors.ts';
import { ListIncidents } from '../application/list-incidents.use-case.ts';
import { ListIncidentArrivals } from '../application/list-incident-arrivals.use-case.ts';
import { GetIncidentDetail } from '../application/get-incident-detail.use-case.ts';
import { GetIncidentTelemetry } from '../application/get-incident-telemetry.use-case.ts';

export interface DashboardRouteDeps {
  readonly reader: DashboardReader;
  readonly feed: ChangeFeed;
}

const HEARTBEAT_MS = 15_000;

/** Rutas públicas de lectura del tablero (R2–R6, R9). Misma proyección con o sin sesión. */
export function createDashboardRoutes(deps: DashboardRouteDeps): Hono {
  const app = new Hono();
  const noStore = { 'Cache-Control': 'no-store' };

  app.get('/incidents', async (c) => {
    try {
      const page = await new ListIncidents(deps.reader).execute({
        status: c.req.query('status'),
        limit: c.req.query('limit'),
        cursor: c.req.query('cursor'),
      });
      return c.json(page, 200, noStore);
    } catch (error) {
      if (error instanceof InvalidDashboardInputError) return c.json({ code: 'invalid_request' }, 400, noStore);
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
