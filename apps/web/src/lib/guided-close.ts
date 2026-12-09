import type { ResolveInput, SessionUser } from './api.ts';
import type { IncidentStatus } from './types.ts';

export const closeOutcomes = [
  { value: 'resolved_with_contact', label: 'Resuelta con el responsable', hint: 'Se tomó una acción y el envío sigue' },
  { value: 'false_alarm', label: 'Falsa alarma', hint: 'La lectura o el evento no representan un riesgo' },
  { value: 'escalated', label: 'Escalada', hint: 'Pasa a seguridad o al cliente' },
  { value: 'tracker_failure', label: 'Falla del rastreador', hint: 'Requiere revisar el dispositivo' },
] as const;

export function canResolve(role: SessionUser['role'] | null, status: IncidentStatus): boolean {
  return (role === 'admin' || role === 'monitorista') && (status === 'open' || status === 'in_progress');
}

type Prepared = { request: ResolveInput; error?: undefined } | { request?: undefined; error: 'result' | 'notes' };

export class CloseDraft {
  result: string = closeOutcomes[0].value;
  notes = '';
  marked: boolean[] = [];
  private previous: { fingerprint: string; id: string } | undefined;
  private readonly newKey: () => string;

  constructor(newKey: () => string = () => crypto.randomUUID()) {
    this.newKey = newKey;
  }

  prepare(expectedStatus: 'open' | 'in_progress', stepCount: number): Prepared {
    if (!closeOutcomes.some(({ value }) => value === this.result)) return { error: 'result' };
    const closingNotes = this.notes.trim();
    if (closingNotes === '') return { error: 'notes' };
    const steps = Array.from({ length: stepCount }, (_, i) => ({ id: `step-${i}`, checked: this.marked[i] === true }));
    const fields = { expectedStatus, outcome: this.result, closingNotes, protocol: stepCount === 0 ? null : { steps } };
    const fingerprint = JSON.stringify(fields);
    if (this.previous?.fingerprint !== fingerprint) this.previous = { fingerprint, id: this.newKey() };
    return { request: { ...fields, idempotencyKey: this.previous.id } };
  }

  finish(): void {
    this.previous = undefined;
  }
}

export function resolutionError(status: number | undefined): string {
  switch (status) {
    case 400:
      return 'Revisa el resultado y las notas de cierre.';
    case 401:
      return 'Inicia sesión para resolver.';
    case 403:
      return 'No tienes permiso para resolver esta incidencia.';
    case 409:
      return 'La incidencia cambió. Tus campos se conservaron. Revisa su estado antes de volver a confirmar.';
    default:
      return 'No se pudo confirmar la resolución. Puedes reintentar.';
  }
}

interface FocusCandidate {
  readonly isConnected: boolean;
  getClientRects(): { readonly length: number };
  matches(selector: string): boolean;
}

export function resolveFocus<T extends FocusCandidate>(trigger: T | null, fallback?: () => T | null): T | null {
  if (trigger !== null && trigger.isConnected && trigger.getClientRects().length > 0 && !trigger.matches(':disabled')) {
    return trigger;
  }
  return fallback?.() ?? null;
}
