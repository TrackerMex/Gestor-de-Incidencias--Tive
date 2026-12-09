import type { AuthActor } from '@/auth/domain/auth-types.ts';
import type { CatalogResolver, OperatorActionStore, ResolveCommand } from '@/incidents/domain/operator-action-ports.ts';
import { InvalidOperatorInputError, OperatorNotFoundError } from '@/incidents/domain/operator-action-errors.ts';
import type { ResolvedProtocol } from '@/incidents/domain/operator-actions.ts';
import { canonicalContent, trimmedNotes, validOutcome, validUuid } from '@/incidents/domain/transition-policy.ts';

export interface ResolveProtocolInput {
  readonly steps: ReadonlyArray<{ id: string; checked: boolean }>;
}

export interface ResolveIncidentInput {
  readonly incidentId: string;
  readonly actor: AuthActor;
  readonly idempotencyKey: string;
  readonly expectedStatus: string;
  readonly outcome: string;
  readonly closingNotes: string;
  readonly protocol?: unknown;
}

const stepId = (index: number): string => `step-${index}`;

const isProtocolShape = (value: unknown): value is ResolveProtocolInput => {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) return false;
  const steps = (value as { steps?: unknown }).steps;
  return (
    Array.isArray(steps) &&
    steps.every(
      (s) => typeof s === 'object' && s !== null && typeof (s as { id?: unknown }).id === 'string',
    )
  );
};

/**
 * Resolución guiada (R3, R13): valida resultado y notas, contrasta el checklist
 * con el catálogo vigente (pasos desconocidos → 400) y delega la transición.
 * El checklist incompleto está permitido; sin alerta no hay protocolo.
 */
export class ResolveIncident {
  private readonly store: OperatorActionStore;
  private readonly catalog: CatalogResolver;
  private readonly now: () => Date;

  constructor(store: OperatorActionStore, catalog: CatalogResolver, now: () => Date = () => new Date()) {
    this.store = store;
    this.catalog = catalog;
    this.now = now;
  }

  async execute(input: ResolveIncidentInput): Promise<ReturnType<OperatorActionStore['applyResolve']>> {
    const incidentId = validUuid(input.incidentId);
    const idempotencyKey = validUuid(input.idempotencyKey);
    if (incidentId === null || idempotencyKey === null) {
      throw new InvalidOperatorInputError('incidencia o clave inválidas');
    }
    if (input.expectedStatus !== 'open' && input.expectedStatus !== 'in_progress') {
      throw new InvalidOperatorInputError('el estado esperado debe ser open o in_progress');
    }
    const outcome = validOutcome(input.outcome);
    if (outcome === null) throw new InvalidOperatorInputError('resultado inválido');
    const closingNotes = trimmedNotes(input.closingNotes);
    if (closingNotes === null) throw new InvalidOperatorInputError('las notas de cierre son obligatorias');
    const context = await this.store.getIncidentContext(incidentId);
    if (context === null) throw new OperatorNotFoundError('incidencia no encontrada');
    if (input.protocol !== undefined && input.protocol !== null && !isProtocolShape(input.protocol)) {
      throw new InvalidOperatorInputError('protocolo inválido');
    }
    const protocol = await this.checkedProtocol(context, input.protocol ?? null);
    const command: ResolveCommand = {
      incidentId,
      actor: input.actor,
      idempotencyKey,
      expectedStatus: input.expectedStatus as ResolveCommand['expectedStatus'],
      outcome,
      closingNotes,
      protocol,
      content: canonicalContent('resolve', {
        expectedStatus: input.expectedStatus,
        outcome,
        closingNotes,
        protocol,
      }),
      now: this.now(),
    };
    return this.store.applyResolve(command);
  }

  private async checkedProtocol(
    context: { readonly alertType: string | null; readonly raw: unknown },
    input: unknown,
  ): Promise<ResolvedProtocol | null> {
    if (input === null || input === undefined) return null;
    if (!isProtocolShape(input)) throw new InvalidOperatorInputError('protocolo inválido');
    if (context.alertType === null) {
      if (input.steps.length > 0) throw new InvalidOperatorInputError('la incidencia no tiene protocolo');
      return null;
    }
    const resolved = await this.catalog(context.alertType, context.raw);
    const current = resolved.protocolSteps.map((text, index) => ({ id: stepId(index), text }));
    const byId = new Map(current.map((s) => [s.id, s.text]));
    for (const step of input.steps) {
      if (!byId.has(step.id) || typeof step.checked !== 'boolean') {
        throw new InvalidOperatorInputError('paso de protocolo desconocido');
      }
    }
    return {
      alertType: context.alertType,
      steps: current.map((s) => {
        const found = input.steps.find((i) => i.id === s.id);
        return { id: s.id, text: s.text, checked: found?.checked ?? false };
      }),
    };
  }
}
