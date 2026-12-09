import type { HumanStatus, OperatorAction, ResolveOutcome, TransitionTarget } from './operator-actions.ts';

/** Transición humana permitida con su estado destino y objetivo remoto, o null si es incompatible. */
export function allowedTransition(
  from: HumanStatus,
  action: 'attend' | 'resolve',
): { to: HumanStatus; target: TransitionTarget } | null {
  if (action === 'attend') {
    return from === 'open' ? { to: 'in_progress', target: 1 } : null;
  }
  return from === 'resolved' ? null : { to: 'resolved', target: 2 };
}

const OUTCOMES: readonly string[] = ['resolved_with_contact', 'false_alarm', 'escalated', 'tracker_failure'];

/** Resultado válido de la maqueta o null. */
export function validOutcome(value: unknown): ResolveOutcome | null {
  return typeof value === 'string' && (OUTCOMES as readonly string[]).includes(value)
    ? (value as ResolveOutcome)
    : null;
}

/** Notas de cierre recortadas o null si están ausentes o en blanco. */
export function trimmedNotes(value: unknown): string | null {
  if (typeof value !== 'string') return null;
  const trimmed = value.trim();
  return trimmed === '' ? null : trimmed;
}

/** Texto de observación recortado o null si está ausente o en blanco. */
export function trimmedText(value: unknown): string | null {
  if (typeof value !== 'string') return null;
  const trimmed = value.trim();
  return trimmed === '' ? null : trimmed;
}

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** UUID válido o null. */
export function validUuid(value: unknown): string | null {
  return typeof value === 'string' && UUID_RE.test(value) ? value : null;
}

/** Contenido canónico para la huella de idempotencia (R6). */
export function canonicalContent(action: OperatorAction, fields: Record<string, unknown>): Record<string, unknown> {
  const sorted = (value: unknown): unknown => {
    if (Array.isArray(value)) return value.map(sorted);
    if (typeof value === 'object' && value !== null) {
      return Object.fromEntries(
        Object.keys(value as Record<string, unknown>)
          .sort()
          .map((key) => [key, sorted((value as Record<string, unknown>)[key])]),
      );
    }
    return value;
  };
  return { action, ...(sorted(fields) as Record<string, unknown>) };
}
