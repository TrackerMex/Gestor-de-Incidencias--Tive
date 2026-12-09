import { InvalidOperatorInputError, OperatorNotFoundError } from '@/incidents/domain/operator-action-errors.ts';
import { decodeOperationsCursor } from './operations-cursor.ts';
import type { OperationsReader, OperationsView } from './operations-reader.ts';

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Detalle operativo con sesión: estado local, sincronización y bitácora (R12). */
export class GetOperations {
  private readonly operations: OperationsReader;

  constructor(operations: OperationsReader) {
    this.operations = operations;
  }

  async execute(input: { incidentId: string; before?: string; limit?: string }): Promise<OperationsView> {
    if (!UUID_RE.test(input.incidentId)) throw new InvalidOperatorInputError('incidencia inválida');
    let limit = 50;
    if (input.limit !== undefined) {
      if (!/^\d+$/.test(input.limit)) throw new InvalidOperatorInputError('límite inválido');
      limit = Number(input.limit);
      if (!Number.isInteger(limit) || limit < 1 || limit > 50) throw new InvalidOperatorInputError('límite inválido');
    }
    let before: { occurredAt: string; id: string } | null = null;
    if (input.before !== undefined) {
      const decoded = decodeOperationsCursor(input.before);
      if (decoded === null) throw new InvalidOperatorInputError('cursor inválido');
      before = decoded;
    }
    const view = await this.operations.getOperations(input.incidentId, { before, limit });
    if (view === null) throw new OperatorNotFoundError('incidencia no encontrada');
    return view;
  }
}
