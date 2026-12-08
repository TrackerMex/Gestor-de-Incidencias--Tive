import { formatMxDateTime } from './format-mx.ts';
import type { WebhookStatusView } from './types.ts';

/** Estado público del webhook (`GET /api/dashboard/webhook-status`, R9 de #8). */
export type WebhookStatusState = 'online' | 'silent' | 'idle' | 'waiting' | 'unknown';

export type WebhookIndicatorTone = 'ok' | 'warn' | 'bad';

export interface WebhookIndicator {
  readonly text: string;
  readonly tone: WebhookIndicatorTone;
  /** Hora absoluta en `America/Mexico_City` para el `title` (o `null`). */
  readonly absoluteMx: string | null;
}

const ageText = (ageSeconds: number): string =>
  ageSeconds < 60 ? `${ageSeconds} s` : `${Math.floor(ageSeconds / 60)} min`;

/**
 * Texto y tono del indicador de cabecera (R10): segundos en vivo, aviso de
 * silencio en ámbar, desconocido en rojo y marca de desactualizado al
 * perder el SSE. Sin vista aún no hay indicador.
 */
export function formatWebhookIndicator(
  view: WebhookStatusView | null,
  ageSeconds: number | null,
  disconnected: boolean,
): WebhookIndicator | null {
  if (view === null) return null;
  const stale = disconnected ? ' · desactualizado' : '';
  const absoluteMx = view.lastWebhookAt === null ? null : formatMxDateTime(view.lastWebhookAt);
  switch (view.status) {
    case 'online':
      return {
        text: `Webhook Tive en línea · último evento hace ${ageText(ageSeconds ?? view.ageSeconds ?? 0)}${stale}`,
        tone: 'ok',
        absoluteMx,
      };
    case 'silent':
      return {
        text: `Sin eventos del webhook hace ${ageText(ageSeconds ?? view.ageSeconds ?? 0)}${stale}`,
        tone: 'warn',
        absoluteMx,
      };
    case 'idle':
      return { text: `Webhook Tive · sin envíos activos${stale}`, tone: 'ok', absoluteMx };
    case 'waiting':
      return { text: `Webhook Tive · esperando eventos${stale}`, tone: 'ok', absoluteMx };
    case 'unknown':
      return { text: `Estado del webhook no disponible${stale}`, tone: 'bad', absoluteMx };
  }
}
