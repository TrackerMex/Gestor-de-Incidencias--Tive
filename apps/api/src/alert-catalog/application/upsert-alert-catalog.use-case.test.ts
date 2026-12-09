import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import type { AlertCatalogEntry, AlertCatalogRepository } from '@/alert-catalog/domain/alert-catalog-ports.ts';
import type { AuditLogger } from '@/auth/domain/auth-ports.ts';
import { DuplicateCatalogEntryError, InvalidCatalogEntryError } from '@/alert-catalog/domain/alert-catalog-errors.ts';
import { UpsertAlertCatalogEntry } from './upsert-alert-catalog.use-case.ts';

const stored = (overrides: Partial<AlertCatalogEntry> = {}): AlertCatalogEntry => ({
  id: '00000000-0000-4000-8000-000000000001',
  alertType: 'temperature',
  alertTypeId: null,
  label: 'Temperatura',
  severity: 'critica',
  protocolSteps: ['Paso 1', 'Paso 2'],
  responseTargetMinutes: 5,
  isDefaultPending: true,
  updatedAt: new Date('2026-12-07T12:00:00.000Z'),
  ...overrides,
});

const logs: Array<Record<string, unknown>> = [];

const audit: AuditLogger = {
  log: (entry) => {
    logs.push({ ...(entry as unknown as Record<string, unknown>) });
    return Promise.resolve();
  },
};

const repo = (
  existing: AlertCatalogEntry | null,
  createBehavior: 'ok' | 'duplicate',
): AlertCatalogRepository & { updated: unknown[] } => {
  const state: { updated: unknown[] } = { updated: [] };
  return {
    ...state,
    list: () => Promise.resolve(existing === null ? [] : [existing]),
    findByAlertType: () => Promise.resolve(existing),
    findByAlertTypes: () => Promise.resolve(existing === null ? [] : [existing]),
    create: (input) => {
      if (createBehavior === 'duplicate') return Promise.reject(new DuplicateCatalogEntryError('duplicado'));
      return Promise.resolve({
        id: '00000000-0000-4000-8000-000000000002',
        alertType: input.alertType,
        alertTypeId: input.alertTypeId ?? null,
        label: input.label,
        severity: input.severity,
        protocolSteps: [...input.protocolSteps],
        responseTargetMinutes: input.responseTargetMinutes,
        isDefaultPending: input.isDefaultPending,
        updatedAt: new Date('2026-12-07T12:00:00.000Z'),
      });
    },
    update: (_alertType, input) => {
      if (existing === null) {
        return Promise.resolve({
          id: '00000000-0000-4000-8000-000000000003',
          alertType: _alertType,
          alertTypeId: null,
          label: input.label,
          severity: input.severity,
          protocolSteps: [...input.protocolSteps],
          responseTargetMinutes: input.responseTargetMinutes,
          isDefaultPending: input.isDefaultPending,
          updatedAt: new Date('2026-12-07T12:00:00.000Z'),
        });
      }
      state.updated.push(input);
      return Promise.resolve({ ...existing, ...input, protocolSteps: [...input.protocolSteps] });
    },
    ensureDefaultPending: () => Promise.resolve(),
  };
};

const valid = {
  alertType: 'temperature',
  label: 'Temperatura',
  severity: 'relevante',
  protocolSteps: ['Nuevo paso 1', 'Nuevo paso 2', 'Nuevo paso 3'],
  responseTargetMinutes: 10,
} as const;

/** R6/R7: validación del borde y auditoría con resumen del cambio. */
describe('R6: UpsertAlertCatalogEntry valida y persiste con is_default_pending = false', () => {
  test('crear válido persiste sin pendiente y devuelve created = true', async () => {
    logs.length = 0;
    const result = await new UpsertAlertCatalogEntry(repo(null, 'ok'), audit).execute({ ...valid }, 'u-admin');
    assert.equal(result.created, true);
    assert.equal(result.entry.severity, 'relevante');
    assert.equal(result.entry.isDefaultPending, false);
    assert.equal(result.entry.responseTargetMinutes, 10);
  });

  test('editar existente actualiza y devuelve created = false', async () => {
    logs.length = 0;
    const result = await new UpsertAlertCatalogEntry(repo(stored(), 'ok'), audit).execute({ ...valid }, 'u-admin');
    assert.equal(result.created, false);
    assert.equal(result.entry.severity, 'relevante');
    assert.equal(result.entry.isDefaultPending, false);
  });

  test('crear duplicado da DuplicateCatalogEntryError sin auditar', async () => {
    logs.length = 0;
    await assert.rejects(
      new UpsertAlertCatalogEntry(repo(null, 'duplicate'), audit).execute({ ...valid }, 'u-admin'),
      DuplicateCatalogEntryError,
    );
    assert.equal(logs.length, 0);
  });

  test('entradas inválidas dan InvalidCatalogEntryError sin tocar nada', async () => {
    const cases: Array<Record<string, unknown>> = [
      { ...valid, label: '   ' },
      { ...valid, severity: 'grave' },
      { ...valid, protocolSteps: [] },
      { ...valid, protocolSteps: ['   '] },
      { ...valid, responseTargetMinutes: 0 },
      { ...valid, responseTargetMinutes: 1.5 },
      { ...valid, alertType: '' },
    ];
    for (const input of cases) {
      logs.length = 0;
      await assert.rejects(
        new UpsertAlertCatalogEntry(repo(null, 'ok'), audit).execute(
          input as {
            alertType: string;
            label: string;
            severity: string;
            protocolSteps: string[];
            responseTargetMinutes: number;
          },
          'u-admin',
        ),
        InvalidCatalogEntryError,
        JSON.stringify(input),
      );
      assert.equal(logs.length, 0, JSON.stringify(input));
    }
  });
});

describe('R7: crear o editar audita actor, acción, objetivo y resumen sin secretos', () => {
  test('create registra anterior nulo y resumen del cambio', async () => {
    logs.length = 0;
    await new UpsertAlertCatalogEntry(repo(null, 'ok'), audit).execute({ ...valid }, 'u-admin');
    assert.equal(logs.length, 1);
    const entry = logs[0] as Record<string, unknown>;
    assert.equal(entry['actorUserId'], 'u-admin');
    assert.equal(entry['action'], 'alert_catalog:create');
    assert.equal(entry['targetId'], 'temperature');
    const detail = entry['detail'] as Record<string, Record<string, unknown>>;
    assert.deepEqual(detail['severity'], { previous: null, current: 'relevante' });
    assert.deepEqual(detail['responseTargetMinutes'], { previous: null, current: 10 });
    assert.deepEqual(detail['protocolSteps'], { previousCount: 0, currentCount: 3 });
    assert.equal(JSON.stringify(entry).includes('password'), false);
  });

  test('update registra anterior y nuevo', async () => {
    logs.length = 0;
    await new UpsertAlertCatalogEntry(repo(stored(), 'ok'), audit).execute({ ...valid }, 'u-admin');
    assert.equal(logs.length, 1);
    const entry = logs[0] as Record<string, unknown>;
    assert.equal(entry['action'], 'alert_catalog:update');
    const detail = entry['detail'] as Record<string, Record<string, unknown>>;
    assert.deepEqual(detail['severity'], { previous: 'critica', current: 'relevante' });
    assert.deepEqual(detail['responseTargetMinutes'], { previous: 5, current: 10 });
    assert.deepEqual(detail['protocolSteps'], { previousCount: 2, currentCount: 3 });
  });
});
