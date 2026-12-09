import { Hono } from 'hono';
import type { WebhookStatusDto } from '@/gap-detection/application/get-webhook-status.use-case.ts';

export interface WebhookStatusRouteDeps {
  readonly status: () => Promise<WebhookStatusDto | null>;
  readonly now: () => Date;
  readonly silenceThresholdSeconds: number;
}

/**
 * Estado público del webhook (R9): lectura local sin sesión, sin Tive y sin
 * solicitar rondas. Sin evaluación previa o con lectura fallida responde 503
 * con estado `unknown` y valores de recepción nulos.
 */
export function createWebhookStatusRoutes(deps: WebhookStatusRouteDeps): Hono {
  const app = new Hono();

  app.get('/', async (c) => {
    let view: WebhookStatusDto | null;
    try {
      view = await deps.status();
    } catch {
      view = null;
    }
    if (view === null) {
      return c.json(
        {
          status: 'unknown',
          lastWebhookAt: null,
          ageSeconds: null,
          evaluatedAt: deps.now().toISOString(),
          silenceThresholdSeconds: deps.silenceThresholdSeconds,
        },
        503,
        { 'Cache-Control': 'no-store' },
      );
    }
    return c.json(view, 200, { 'Cache-Control': 'no-store' });
  });

  return app;
}

/** Stub 503 cuando #8 no está cableado (sin detector no hay estado). */
export function createDisabledWebhookStatusRoutes(): Hono {
  return new Hono().all('/*', (c) => c.json({ code: 'unavailable' }, 503));
}
