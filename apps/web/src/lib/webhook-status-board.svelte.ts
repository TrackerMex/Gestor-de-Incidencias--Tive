import { getWebhookStatus } from './api.ts';
import type { WebhookStatusView } from './types.ts';

/** Instante de la última instantánea válida conocida por el documento. */
export const webhookUi = $state({
  view: null as WebhookStatusView | null,
  /** Segundos locales desde la última instantánea (el servidor no sondea). */
  tick: 0,
  failed: false,
});

let started = false;
let timer: ReturnType<typeof setInterval> | null = null;

/** Lee el estado público y arranca el segundero local (una vez por documento). */
export function initWebhookStatus(): void {
  if (started || typeof window === 'undefined') return;
  started = true;
  void refreshWebhookStatus();
  timer = setInterval(() => {
    webhookUi.tick += 1;
  }, 1000);
  if (typeof timer === 'object' && timer !== null && 'unref' in timer) {
    (timer as unknown as { unref(): void }).unref();
  }
}

/** Relee el endpoint tras cada señal SSE de #11 (sin abrir otro stream). */
export async function refreshWebhookStatus(): Promise<void> {
  try {
    webhookUi.view = await getWebhookStatus();
    webhookUi.failed = false;
  } catch {
    webhookUi.view = null;
    webhookUi.failed = true;
  } finally {
    webhookUi.tick = 0;
  }
}
