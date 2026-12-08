import type { PublicWebhookStatus } from './gap-types.ts';

export interface PublicStatusInput {
  readonly lastWebhookAt: Date | null;
  /** Envíos activos confirmados; `null` si el contexto no es utilizable. */
  readonly activeShipments: number | null;
  readonly now: Date;
  readonly silenceMs: number;
}

/**
 * Estado público del webhook (R9): la misma evaluación que usan R2 y R4.
 * Reciente prima sobre todo; sin contexto solo hay `online` con evidencia
 * o `unknown`; cero activos confirmados habilita `idle`.
 */
export function classifyPublicStatus(input: PublicStatusInput): PublicWebhookStatus {
  const ageMs = input.lastWebhookAt === null ? null : Math.max(0, input.now.getTime() - input.lastWebhookAt.getTime());
  if (ageMs !== null && ageMs < input.silenceMs) return 'online';
  if (input.activeShipments !== null && input.activeShipments === 0) return 'idle';
  if (input.activeShipments === null) return 'unknown';
  if (input.lastWebhookAt === null) return 'waiting';
  return 'silent';
}
