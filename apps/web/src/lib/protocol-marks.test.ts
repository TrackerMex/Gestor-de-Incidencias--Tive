import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { reconcileProtocolMarks } from './protocol-marks.ts';

/** R5 (#21): un refresco de la misma incidencia conserva las marcas de los pasos que siguen presentes. */
describe('R5 (#21): reconcileProtocolMarks concilia las marcas por texto y ordinal', () => {
  const steps = ['Llamar al conductor', 'Verificar sello', 'Avisar al cliente'];

  test('mismo protocolo: se conservan todas las marcas', () => {
    assert.deepEqual(reconcileProtocolMarks(steps, [true, false, true], steps), [true, false, true]);
  });

  test('protocolo reordenado: cada marca sigue a su paso', () => {
    const next = ['Avisar al cliente', 'Llamar al conductor', 'Verificar sello'];
    assert.deepEqual(reconcileProtocolMarks(steps, [true, false, true], next), [true, true, false]);
  });

  test('pasos añadidos: quedan sin marcar y los existentes conservan su marca', () => {
    const next = ['Llamar al conductor', 'Paso nuevo', 'Verificar sello', 'Avisar al cliente', 'Cerrar bitácora'];
    assert.deepEqual(reconcileProtocolMarks(steps, [true, true, false], next), [true, false, true, false, false]);
  });

  test('pasos retirados: sus marcas se descartan', () => {
    const next = ['Llamar al conductor', 'Avisar al cliente'];
    assert.deepEqual(reconcileProtocolMarks(steps, [false, true, true], next), [false, true]);
  });

  test('texto editado: cuenta como paso nuevo y pierde la marca', () => {
    const next = ['Llamar al conductor', 'Verificar el sello', 'Avisar al cliente'];
    assert.deepEqual(reconcileProtocolMarks(steps, [true, true, true], next), [true, false, true]);
  });

  test('duplicados: entre textos idénticos cuenta además el orden de aparición', () => {
    const before = ['Revisar', 'Llamar', 'Revisar'];
    // Solo la segunda aparición de «Revisar» estaba marcada.
    assert.deepEqual(reconcileProtocolMarks(before, [false, false, true], ['Revisar', 'Revisar', 'Llamar']), [
      false,
      true,
      false,
    ]);
    // Si desaparece una de las dos, la que queda es la primera aparición.
    assert.deepEqual(reconcileProtocolMarks(before, [false, false, true], ['Llamar', 'Revisar']), [false, false]);
    assert.deepEqual(reconcileProtocolMarks(before, [true, false, false], ['Llamar', 'Revisar']), [false, true]);
  });

  test('marcas incompletas o protocolo vacío: lo que falta cuenta como no marcado', () => {
    assert.deepEqual(reconcileProtocolMarks(steps, [true], steps), [true, false, false]);
    assert.deepEqual(reconcileProtocolMarks([], [], steps), [false, false, false]);
    assert.deepEqual(reconcileProtocolMarks(steps, [true, true, true], []), []);
  });

  test('no muta las entradas', () => {
    const marks = [true, false, true];
    const previous = [...steps];
    reconcileProtocolMarks(previous, marks, ['Avisar al cliente']);
    assert.deepEqual(marks, [true, false, true]);
    assert.deepEqual(previous, steps);
  });
});
