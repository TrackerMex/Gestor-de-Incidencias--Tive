import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import type { AlertCatalogEntry, AlertCatalogRepository } from '@/alert-catalog/domain/alert-catalog-ports.ts';
import { DEFAULT_CATALOG_ENTRY } from '@/alert-catalog/domain/alert-catalog-types.ts';
import { ResolveAlertCatalogEntry } from './resolve-alert-catalog.use-case.ts';

const entry = (overrides: Partial<AlertCatalogEntry> = {}): AlertCatalogEntry => ({
  id: '00000000-0000-4000-8000-000000000001',
  alertType: 'temperature',
  alertTypeId: null,
  label: 'Temperatura',
  severity: 'critica',
  protocolSteps: ['Paso 1', 'Paso 2'],
  responseTargetMinutes: 5,
  isDefaultPending: false,
  updatedAt: new Date('2026-12-07T12:00:00.000Z'),
  ...overrides,
});

const repo = (stored: AlertCatalogEntry | null, ensured: string[] = []): AlertCatalogRepository => ({
  list: () => Promise.resolve(stored === null ? [] : [stored]),
  findByAlertType: () => Promise.resolve(stored),
  findByAlertTypes: () => Promise.resolve(stored === null ? [] : [stored]),
  create: () => Promise.resolve(stored ?? entry()),
  update: () => Promise.resolve(stored),
  ensureDefaultPending: (alertType: string) => {
    ensured.push(alertType);
    return Promise.resolve();
  },
});

/** R3/R4: materialización de desconocidos y punto de extensión de severidad. */
describe('R3: ResolveAlertCatalogEntry materializa tipos desconocidos como pendientes', () => {
  test('tipo desconocido se materializa y devuelve el valor por defecto pendiente', async () => {
    const ensured: string[] = [];
    const resolved = await new ResolveAlertCatalogEntry(repo(null, ensured), { readSeverity: () => null }).execute({
      alertType: 'tipo-nuevo-xyz',
    });
    assert.deepEqual(ensured, ['tipo-nuevo-xyz']);
    assert.deepEqual(resolved, {
      alertType: 'tipo-nuevo-xyz',
      label: 'tipo-nuevo-xyz',
      severity: DEFAULT_CATALOG_ENTRY.severity,
      protocolSteps: [...DEFAULT_CATALOG_ENTRY.protocolSteps],
      responseTargetMinutes: DEFAULT_CATALOG_ENTRY.responseTargetMinutes,
      catalogPending: true,
    });
  });

  test('tipo conocido devuelve sus valores sin materializar', async () => {
    const ensured: string[] = [];
    const resolved = await new ResolveAlertCatalogEntry(repo(entry(), ensured), { readSeverity: () => null }).execute({
      alertType: 'temperature',
    });
    assert.deepEqual(ensured, []);
    assert.deepEqual(resolved, {
      alertType: 'temperature',
      label: 'Temperatura',
      severity: 'critica',
      protocolSteps: ['Paso 1', 'Paso 2'],
      responseTargetMinutes: 5,
      catalogPending: false,
    });
  });

  test('alertType nulo no materializa y devuelve todo nulo', async () => {
    const ensured: string[] = [];
    const resolved = await new ResolveAlertCatalogEntry(repo(null, ensured), { readSeverity: () => 'critica' }).execute(
      {
        alertType: null,
      },
    );
    assert.deepEqual(ensured, []);
    assert.deepEqual(resolved, {
      alertType: null,
      label: null,
      severity: null,
      protocolSteps: [],
      responseTargetMinutes: null,
      catalogPending: false,
    });
  });
});

describe('R4: el campo personalizado prioriza la severidad manteniendo protocolo y meta', () => {
  test('override válido sustituye solo la severidad del catálogo', async () => {
    const resolved = await new ResolveAlertCatalogEntry(repo(entry()), { readSeverity: () => 'ordinaria' }).execute({
      alertType: 'temperature',
      raw: { severity: 'ordinaria' },
    });
    assert.equal(resolved.severity, 'ordinaria');
    assert.deepEqual(resolved.protocolSteps, ['Paso 1', 'Paso 2']);
    assert.equal(resolved.responseTargetMinutes, 5);
    assert.equal(resolved.catalogPending, false);
  });

  test('override ausente o inválido cae al catálogo', async () => {
    for (const readSeverity of [() => null, () => 'desconocida' as never]) {
      const resolved = await new ResolveAlertCatalogEntry(repo(entry()), { readSeverity }).execute({
        alertType: 'temperature',
        raw: {},
      });
      assert.equal(resolved.severity, 'critica');
    }
  });

  test('override sobre tipo desconocido usa el protocolo y la meta por defecto', async () => {
    const ensured: string[] = [];
    const resolved = await new ResolveAlertCatalogEntry(repo(null, ensured), { readSeverity: () => 'critica' }).execute(
      {
        alertType: 'tipo-nuevo-xyz',
        raw: { severity: 'critica' },
      },
    );
    assert.deepEqual(ensured, ['tipo-nuevo-xyz']);
    assert.equal(resolved.severity, 'critica');
    assert.deepEqual(resolved.protocolSteps, [...DEFAULT_CATALOG_ENTRY.protocolSteps]);
    assert.equal(resolved.responseTargetMinutes, DEFAULT_CATALOG_ENTRY.responseTargetMinutes);
    assert.equal(resolved.catalogPending, true);
  });
});
