import { Hono } from 'hono';
import type { CheckHealth } from './health/application/check-health.use-case.ts';
import { healthRoutes } from './health/infrastructure/health.routes.ts';
import { ingestionRoutes, type IngestionRouteDeps } from './ingestion/infrastructure/ingestion.routes.ts';

export interface AppDependencies {
  readonly checkHealth: CheckHealth;
  /** Con secreto ausente o vacío la ruta responde 503 (R3 de #3). */
  readonly ingestion: IngestionRouteDeps;
}

/** Construye la app HTTP con los casos de uso ya cableados (sin red ni base). */
export function createApp(deps: AppDependencies): Hono {
  return new Hono()
    .route('/health', healthRoutes(deps.checkHealth))
    .route('/webhooks/tive', ingestionRoutes(deps.ingestion));
}
