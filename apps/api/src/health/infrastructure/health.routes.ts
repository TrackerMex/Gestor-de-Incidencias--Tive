import { Hono } from 'hono';
import type { CheckHealth } from '@/health/application/check-health.use-case.ts';

/** Rutas HTTP de salud: traduce el resultado del caso de uso a 200/503 (R4, R5). */
export function healthRoutes(checkHealth: CheckHealth): Hono {
  return new Hono().get('/', async (c) => {
    const { database } = await checkHealth.execute();
    return database === 'up'
      ? c.json({ status: 'ok', database: 'up' }, 200)
      : c.json({ status: 'error', database: 'down' }, 503);
  });
}
