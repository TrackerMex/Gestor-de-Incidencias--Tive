import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { sanitizeSpreadsheetCell } from './spreadsheet-cell.ts';

/** R5: neutralización de fórmulas de Excel anteponiendo `'`. */
describe('R5: las celdas de texto no pueden iniciar fórmulas', () => {
  test('antepone apóstrofe a inicios peligrosos y deja el resto intacto', () => {
    assert.equal(sanitizeSpreadsheetCell('=SUMA(A1:A2)'), "'=SUMA(A1:A2)");
    assert.equal(sanitizeSpreadsheetCell('+1+1'), "'+1+1");
    assert.equal(sanitizeSpreadsheetCell('-1-1'), "'-1-1");
    assert.equal(sanitizeSpreadsheetCell('@SUMA(A1)'), "'@SUMA(A1)");
    assert.equal(sanitizeSpreadsheetCell('\t=CMD()'), "'\t=CMD()");
    assert.equal(sanitizeSpreadsheetCell('\r=CMD()'), "'\r=CMD()");
    assert.equal(sanitizeSpreadsheetCell('  =SUMA(A1)'), "'  =SUMA(A1)");
    assert.equal(sanitizeSpreadsheetCell('Normal 123'), 'Normal 123');
    assert.equal(sanitizeSpreadsheetCell('2026-12-01 10:00:00'), '2026-12-01 10:00:00');
    assert.equal(sanitizeSpreadsheetCell('Sin eventos del webhook hace 5 min'), 'Sin eventos del webhook hace 5 min');
  });

  test('no inventa apóstrofes en valores no textuales', () => {
    assert.equal(sanitizeSpreadsheetCell(42), 42);
    assert.equal(sanitizeSpreadsheetCell(null), null);
  });
});
