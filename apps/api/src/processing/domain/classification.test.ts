import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { classifyEvent } from './classification.ts';

describe('R2: la forma del payload decide lectura, alerta o desconocido', () => {
  test('objeto con Alert → alerta aunque traiga telemetría', () => {
    assert.equal(
      classifyEvent({ Alert: { AlertId: 'a', IsClosed: false }, DeviceId: 'D1', Temperature: { Celsius: 21 } }),
      'alert',
    );
  });

  test('objeto con DeviceId sin Alert → lectura', () => {
    assert.equal(classifyEvent({ DeviceId: 'D1', EntryTimeEpoch: 1700000000000 }), 'reading');
  });

  test('sin Alert ni DeviceId, raíz no-objeto o DeviceId vacío → desconocido', () => {
    assert.equal(classifyEvent({ EntityName: 'x' }), 'unknown-shape');
    assert.equal(classifyEvent({ DeviceId: '' }), 'unknown-shape');
    assert.equal(classifyEvent({ DeviceId: 123 }), 'unknown-shape');
    assert.equal(classifyEvent({ Alert: null, DeviceId: 'D1' }), 'reading');
    assert.equal(classifyEvent([]), 'unknown-shape');
    assert.equal(classifyEvent('hola'), 'unknown-shape');
    assert.equal(classifyEvent(null), 'unknown-shape');
  });
});
