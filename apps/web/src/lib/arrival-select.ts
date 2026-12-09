/** Política visual de altas SSE (R4–R5): quién se selecciona y quién solo se señala. */

export type ArrivalOrigin = 'webhook' | 'api' | 'unknown';

export interface VisualArrival {
  readonly seq: string;
  readonly incidentId: string;
  readonly simulation: boolean;
  readonly origin: ArrivalOrigin;
}

export interface VisualSelectInput {
  readonly arrival: VisualArrival;
  /** Hueco de desconexión o recuperación: nunca selecciona. */
  readonly gap: boolean;
  readonly visibleInQueue: boolean;
  readonly editing: boolean;
  readonly dialogOpen: boolean;
  /** Selección en el momento de evaluar. */
  readonly selectedNow: string | null;
  /** Selección cuando llegó el alta (para detectar intervención manual). */
  readonly selectedAtArrival: string | null;
  /** Última incidencia que seleccionamos nosotros. */
  readonly lastAutoId: string | null;
  /** Hay un detalle abierto que se puede cambiar sin interrumpir (#11 R10). */
  readonly hasSelection: boolean;
}

export type VisualDecision =
  | { readonly kind: 'select'; readonly incidentId: string }
  | { readonly kind: 'highlight'; readonly incidentId: string }
  | { readonly kind: 'pill'; readonly incidentId: string }
  | { readonly kind: 'ignore' };

/**
 * Decide ante un alta: la simulación se ignora; las recuperaciones y la
 * conciliación solo se señalan; la edición, el diálogo y la selección manual
 * posterior cancelan en silencio; con detalle abierto y fila visible se
 * selecciona sin añadir historial; sin detalle abierto o sin fila visible
 * solo se señala (resaltado o píldora «Nueva incidencia»).
 */
export function decideVisualSelect(input: VisualSelectInput): VisualDecision {
  const { arrival } = input;
  if (arrival.simulation) return { kind: 'ignore' };
  if (input.selectedNow === arrival.incidentId) return { kind: 'ignore' };
  if (
    input.selectedAtArrival !== input.selectedNow &&
    input.selectedNow !== input.lastAutoId
  ) {
    return { kind: 'ignore' };
  }
  if (input.gap || arrival.origin === 'api') {
    return input.visibleInQueue
      ? { kind: 'highlight', incidentId: arrival.incidentId }
      : { kind: 'pill', incidentId: arrival.incidentId };
  }
  if (input.editing || input.dialogOpen) {
    return input.visibleInQueue
      ? { kind: 'highlight', incidentId: arrival.incidentId }
      : { kind: 'pill', incidentId: arrival.incidentId };
  }
  // Sin detalle abierto no se navega (convive con #11 R10): solo se señala.
  if (!input.hasSelection) {
    return input.visibleInQueue
      ? { kind: 'highlight', incidentId: arrival.incidentId }
      : { kind: 'pill', incidentId: arrival.incidentId };
  }
  if (input.visibleInQueue) return { kind: 'select', incidentId: arrival.incidentId };
  return { kind: 'pill', incidentId: arrival.incidentId };
}

/** Comparador de `seq` decimal exacto (corte de intervalo de #13). */
export function isNewerSeq(candidate: string, reference: string | null): boolean {
  if (reference === null) return true;
  if (candidate.length !== reference.length) return candidate.length > reference.length;
  return candidate > reference;
}
