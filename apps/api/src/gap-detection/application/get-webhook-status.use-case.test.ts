import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { GetWebhookStatus } from './get-webhook-status.use-case.ts';
import type { PublicWebhookView } from '@/gap-detection/domain/gap-types.ts';

const viewOf = (overrides: Partial<PublicWebhookView> = {}): PublicWebhookView => ({
  status: 'online',
  lastWebhookAt: new Date('2026-12-08T00:00:00.000Z'),
  ageSeconds: 10,
  evaluatedAt: new Date('2026-12-08T00:00:10.000Z'),
  silenceThresholdSeconds: 900,
  ...overrides,
});

/** R9: el estado público se sirve sin sesión a partir de la última evaluación. */
describe('R9: GetWebhookStatus serializa la vista sin exponer internos', () => {
  test('convierte fechas a ISO y conserva el contrato exacto', async () => {
    const useCase = new GetWebhookStatus({ peekPublicStatus: () => Promise.resolve(viewOf()) });
    assert.deepEqual(await useCase.execute(), {
      status: 'online',
      lastWebhookAt: '2026-12-08T00:00:00.000Z',
      ageSeconds: 10,
      evaluatedAt: '2026-12-08T00:00:10.000Z',
      silenceThresholdSeconds: 900,
    });
  });

  test('sin evaluación previa devuelve nulo para el 503', async () => {
    const useCase = new GetWebhookStatus({ peekPublicStatus: () => Promise.resolve(null) });
    assert.equal(await useCase.execute(), null);
  });

  test('un fallo interno del detector se propaga como nulo', async () => {
    const useCase = new GetWebhookStatus({
      peekPublicStatus: () => Promise.reject(new Error('SECRETO-INTERNO-xyz')),
    });
    await assert.rejects(useCase.execute(), /SECRETO-INTERNO-xyz/);
  });
});
