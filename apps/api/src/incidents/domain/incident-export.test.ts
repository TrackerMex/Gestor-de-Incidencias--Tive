import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { EXPORT_COLUMNS, toExportCells } from './incident-export.ts';

/** R4: columnas exactas, etiquetas y fechas MX con sanitización. */
describe('R4: la fila del Excel usa las 13 columnas y hora de México', () => {
  test('mapea estados, severidad, resultado y fechas con escape de fórmulas', () => {
    assert.deepEqual(
      [...EXPORT_COLUMNS],
      [
        'ID de incidencia',
        'Estado',
        'Severidad',
        'Tipo de alerta',
        'Dispositivo',
        'Envío',
        'Apertura (Hora de México)',
        'Cierre del sensor (Hora de México)',
        'Atendida por',
        'Resolución (Hora de México)',
        'Resultado de cierre',
        'Notas de cierre',
        'Última observación',
      ],
    );
    const cells = toExportCells({
      id: '11111111-1111-4111-8111-111111111111',
      status: 'open',
      severity: 'critica',
      alertType: 'TEMP_HIGH',
      deviceId: 'dev-a',
      shipmentId: null,
      openedAt: new Date('2026-12-01T10:00:00.000Z'),
      closedAt: new Date('2026-12-01T11:00:00.000Z'),
      attendedByEmail: 'mon@example.com',
      resolvedAt: new Date('2026-12-01T12:00:00.000Z'),
      outcome: 'resolved_with_contact',
      closingNotes: '=SUMA(A1)',
      lastObservation: 'Sin novedad',
    });
    assert.equal(cells.length, 13);
    assert.equal(cells[1], 'Abierta · condición cerrada');
    assert.equal(cells[2], 'Crítica');
    assert.equal(cells[6], '2026-12-01 04:00:00');
    assert.equal(cells[7], '2026-12-01 05:00:00');
    assert.equal(cells[9], '2026-12-01 06:00:00');
    assert.equal(cells[10], 'Resuelta con el responsable');
    assert.equal(cells[11], "'=SUMA(A1)");
  });

  test('resuelta sin cierre de sensor ni observación deja celdas vacías', () => {
    const cells = toExportCells({
      id: 'x',
      status: 'resolved',
      severity: null,
      alertType: null,
      deviceId: 'dev-b',
      shipmentId: 'S1',
      openedAt: new Date('2026-12-02T00:00:00.000Z'),
      closedAt: null,
      attendedByEmail: null,
      resolvedAt: null,
      outcome: null,
      closingNotes: null,
      lastObservation: null,
    });
    assert.equal(cells[1], 'Resuelta');
    assert.equal(cells[2], '');
    assert.equal(cells[7], '');
    assert.equal(cells[9], '');
  });
});
