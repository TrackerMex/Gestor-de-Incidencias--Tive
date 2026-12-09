import { Hono } from 'hono';
import { GetAnalytics } from '@/analytics/application/get-analytics.use-case.ts';
import { InvalidAnalyticsInputError } from '@/analytics/domain/analytics-errors.ts';
import type { AnalyticsRepository } from '@/analytics/domain/analytics-repository.ts';

export interface AnalyticsRouteDeps {
  readonly repository: AnalyticsRepository;
  /** Umbral de reincidentes de `loadAnalyticsConfig` (R5). */
  readonly repeatThreshold: number;
}

/** Analítica pública agregada (R1–R7): sin sesión, sin datos privados. */
export function createAnalyticsRoutes(deps: AnalyticsRouteDeps): Hono {
  const app = new Hono();
  const noStore = { 'Cache-Control': 'no-store' };

  app.get('/', async (c) => {
    try {
      const summary = await new GetAnalytics(deps.repository).execute({
        period: c.req.query('period'),
        from: c.req.query('from'),
        to: c.req.query('to'),
        repeatThreshold: deps.repeatThreshold,
      });
      return c.json(summary, 200, noStore);
    } catch (error) {
      if (error instanceof InvalidAnalyticsInputError) return c.json({ code: 'invalid_request' }, 400, noStore);
      return c.json({ code: 'unavailable' }, 503, noStore);
    }
  });

  return app;
}

/** Degradación sin repositorio: responde 503 sin tumbar el resto. */
export function createDisabledAnalyticsRoutes(): Hono {
  const noStore = { 'Cache-Control': 'no-store' };
  return new Hono().all('/*', (c) => c.json({ code: 'unavailable' }, 503, noStore));
}
