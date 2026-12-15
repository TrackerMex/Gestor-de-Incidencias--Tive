import assert from 'node:assert/strict';
import test from 'node:test';
import { alertLabel, alertUnit, alertCode } from './alert-label.ts';
import { composeAnnouncement } from './announcement.ts';

test('R6 R9 R10 traduce tipos de Tive, unidades y avisos sin perder etiquetas propias', () => {
  assert.equal(alertLabel('ShipmentStopped', 'ShipmentStopped'), 'Envío detenido');
  assert.equal(alertLabel('LocationPerimeter'), 'Perímetro de ubicación');
  assert.equal(alertLabel('LIGHT_CHANGES'), 'Cambios de luz');
  assert.equal(alertLabel('shock', 'Impacto/shock'), 'Impacto');
  assert.equal(alertLabel('Light', 'Apertura de caja'), 'Apertura de caja');
  assert.equal(alertLabel('tipo-nuevo'), 'tipo-nuevo');
  assert.equal(alertUnit('Minutes', 1), 'minuto');
  assert.equal(alertUnit('Hours', 2), 'horas');
  assert.match(
    composeAnnouncement({ severity: 'critica', alertTypeLabel: 'ShipmentStopped', deviceId: 'A' })!.voiceText,
    /Envío detenido/,
  );
});

test('R10 el filtro acepta el nombre visible o el código sin confundir tipos', () => {
  const labels = { ShipmentStopped: 'ShipmentStopped', Light: 'Luz de caja' };
  assert.equal(alertCode('envio detenido', labels), 'ShipmentStopped');
  assert.equal(alertCode('Luz de caja', labels), 'Light');
  assert.equal(alertCode('TEMP_HIGH', labels), 'TEMP_HIGH');
  assert.equal(alertCode('X', { a: 'X', b: 'X' }), 'X');
  assert.equal(alertCode('Temperatura', { temperature: 'Temperatura' }, 'temp'), 'temp');
});
