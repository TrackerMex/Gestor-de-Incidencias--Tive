import type { ReconciliationReason, ReconciliationScope } from './reconciliation-types.ts';
import type { ShipmentCheckpointState } from './reconciliation-types.ts';

/**
 * Transiciones puras del checkpoint por envío (R5). Las comparten el
 * adaptador Drizzle y los fakes de test para que la regla sea única:
 * el éxito avanza el cursor a `roundStartedAt`, pone fallos a cero y saca
 * de apartados; el fallo conserva el cursor, suma uno y aparta al tope.
 */
export function nextSuccessState(
  shipmentId: string,
  previous: ShipmentCheckpointState | null,
  cursorAt: Date,
): ShipmentCheckpointState {
  return {
    shipmentId,
    cursorAt,
    consecutiveFailures: 0,
    parked: false,
    parkedAt: null,
    lastAttemptAt: cursorAt,
    closed: previous?.closed ?? false,
  };
}

export function nextFailureState(
  shipmentId: string,
  previous: ShipmentCheckpointState | null,
  attemptedAt: Date,
  maxFailures: number,
): ShipmentCheckpointState {
  const failures = (previous?.consecutiveFailures ?? 0) + 1;
  const parked = failures >= maxFailures;
  return {
    shipmentId,
    cursorAt: previous?.cursorAt ?? attemptedAt,
    consecutiveFailures: failures,
    parked,
    parkedAt: parked ? (previous?.parkedAt ?? attemptedAt) : null,
    lastAttemptAt: attemptedAt,
    closed: previous?.closed ?? false,
  };
}

/**
 * Elegibilidad de un envío apartado (vinculante 2026-12-07): «Conciliar
 * ahora» los incluye siempre, el pedido puntual exacto de #8 se intenta una
 * vez, y los demás se reintentan solos cada `parkedRetryMinutes`.
 */
export function isParkedEligible(
  state: ShipmentCheckpointState,
  scope: ReconciliationScope,
  reason: ReconciliationReason,
  now: Date,
  parkedRetryMinutes: number,
): boolean {
  if (!state.parked) return true;
  if (reason === 'manual') return true;
  if (scope.kind === 'shipment' && scope.shipmentId === state.shipmentId) return true;
  if (state.lastAttemptAt === null) return true;
  return now.getTime() - state.lastAttemptAt.getTime() >= parkedRetryMinutes * 60_000;
}
