import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { ExcelExportWorkbook, readExportCells } from './excel-export-workbook.ts';

/** R5: el `.xlsx` conserva el escape de fórmulas celda por celda. */
describe('R5: el libro generado neutraliza fórmulas', () => {
  test('antepone apóstrofe y mantiene cabecera exacta', async () => {
    const writer = new ExcelExportWorkbook();
    const buffer = await writer.write(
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
      [
        [
          '1',
          'Abierta',
          'Crítica',
          'TEMP_HIGH',
          'dev-a',
          '',
          '2026-12-01 04:00:00',
          '',
          '',
          '',
          '',
          "'=SUMA(A1)",
          "'+1",
        ],
      ],
    );
    assert.ok(buffer.length > 0);
    const cells = await readExportCells(buffer);
    assert.equal(cells[0]?.length, 13);
    assert.deepEqual(cells[0], [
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
    ]);
    assert.equal(cells[1]?.[11], "'=SUMA(A1)");
    assert.equal(cells[1]?.[12], "'+1");
  });
});
