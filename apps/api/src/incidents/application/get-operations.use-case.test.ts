import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import type { OperationsReader, OperationsView } from './operations-reader.ts';
import { GetOperations } from './get-operations.use-case.ts';
import { InvalidOperatorInputError, OperatorNotFoundError } from '@/incidents/domain/operator-action-errors.ts';

const view: OperationsView = {
  incident: { id: 'i-1', status: 'open' },
  attendedBy: null,
  sync: null,
  events: [],
  nextCursor: null,
};

const reader = (result: OperationsView | null): OperationsReader => ({
  getOperations: () => Promise.resolve(result),
});

/** R12: el detalle operativo valida sus parámetros y exige incidencia existente. */
describe('R12: GetOperations valida UUID, cursor y límite', () => {
  test('UUID mal formado, cursor roto o límite fuera de rango dan 400', async () => {
    const useCase = new GetOperations(reader(view));
    await assert.rejects(useCase.execute({ incidentId: 'no-uuid' }), InvalidOperatorInputError);
    await assert.rejects(
      useCase.execute({ incidentId: '11111111-1111-4111-8111-111111111111', before: 'zzz' }),
      InvalidOperatorInputError,
    );
    await assert.rejects(
      useCase.execute({
        incidentId: '11111111-1111-4111-8111-111111111111',
        before: Buffer.from(JSON.stringify({ occurredAt: 'ayer', id: 'x' }), 'utf8').toString('base64url'),
      }),
      InvalidOperatorInputError,
    );
    for (const limit of ['0', '51', 'abc']) {
      await assert.rejects(
        useCase.execute({ incidentId: '11111111-1111-4111-8111-111111111111', limit }),
        InvalidOperatorInputError,
      );
    }
  });

  test('incidencia inexistente da 404', async () => {
    const useCase = new GetOperations(reader(null));
    await assert.rejects(
      useCase.execute({ incidentId: '11111111-1111-4111-8111-111111111111' }),
      OperatorNotFoundError,
    );
  });

  test('cursor válido y límite por defecto pasan al lector', async () => {
    let seen: unknown = null;
    const useCase = new GetOperations({
      getOperations: (incidentId: string, input) => {
        seen = { incidentId, input };
        return Promise.resolve(view);
      },
    });
    const cursor = Buffer.from(JSON.stringify({ occurredAt: '2026-12-07T12:00:00.000Z', id: '7' }), 'utf8').toString(
      'base64url',
    );
    await useCase.execute({ incidentId: '11111111-1111-4111-8111-111111111111', before: cursor });
    assert.deepEqual(seen, {
      incidentId: '11111111-1111-4111-8111-111111111111',
      input: { before: { occurredAt: '2026-12-07T12:00:00.000Z', id: '7' }, limit: 50 },
    });
  });
});
