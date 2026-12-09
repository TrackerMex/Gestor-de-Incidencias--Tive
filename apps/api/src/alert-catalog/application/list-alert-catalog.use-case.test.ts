import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import type { AlertCatalogEntry, AlertCatalogRepository } from '@/alert-catalog/domain/alert-catalog-ports.ts';
import { ListAlertCatalog } from './list-alert-catalog.use-case.ts';
import { initialCatalogEntries } from '@/alert-catalog/domain/alert-catalog-initial.ts';

/** R5: la lectura pública lista el catálogo ordenado. */
describe('R5: ListAlertCatalog devuelve las entradas ordenadas por alert_type', () => {
  test('ordena por alert_type ascendente', async () => {
    const b: AlertCatalogEntry = {
      id: 'b',
      alertType: 'shock',
      alertTypeId: null,
      label: 'Impacto/shock',
      severity: 'critica',
      protocolSteps: ['a'],
      responseTargetMinutes: 5,
      isDefaultPending: false,
      updatedAt: new Date('2026-12-07T12:00:00.000Z'),
    };
    const a: AlertCatalogEntry = {
      ...b,
      id: 'a',
      alertType: 'battery',
      severity: 'ordinaria',
      responseTargetMinutes: 30,
    };
    const reader: AlertCatalogRepository = {
      list: () => Promise.resolve([b, a]),
      findByAlertType: () => Promise.resolve(null),
      findByAlertTypes: () => Promise.resolve([]),
      create: () => Promise.reject(new Error('no usado')),
      update: () => Promise.resolve(null),
      ensureDefaultPending: () => Promise.resolve(),
    };
    assert.deepEqual(
      (await new ListAlertCatalog(reader).execute()).map((e) => e.alertType),
      ['battery', 'shock'],
    );
  });
});

/** R2: valores iniciales de la maqueta (decisión 8). */
describe('R2: initialCatalogEntries trae las 10 categorías con metas de la maqueta', () => {
  test('tres críticas a 5 min, cuatro relevantes a 10 min y tres ordinarias a 30 min', () => {
    const entries = initialCatalogEntries();
    assert.equal(entries.length, 10);
    assert.deepEqual(
      entries
        .filter((e) => e.severity === 'critica')
        .map((e) => e.alertType)
        .sort(),
      ['light', 'shock', 'temperature'],
    );
    assert.deepEqual(
      entries
        .filter((e) => e.severity === 'relevante')
        .map((e) => e.alertType)
        .sort(),
      ['delay', 'geofence', 'humidity', 'pressure'],
    );
    assert.deepEqual(
      entries
        .filter((e) => e.severity === 'ordinaria')
        .map((e) => e.alertType)
        .sort(),
      ['battery', 'connectivity', 'stop'],
    );
    for (const e of entries) {
      assert.equal(e.responseTargetMinutes, e.severity === 'critica' ? 5 : e.severity === 'relevante' ? 10 : 30);
      assert.ok(e.label.trim().length > 0, e.alertType);
      assert.ok(e.protocolSteps.length > 0 && e.protocolSteps.every((s) => s.trim().length > 0), e.alertType);
    }
  });
});
