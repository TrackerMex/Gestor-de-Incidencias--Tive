import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { selectVoice } from './voice-select.ts';

/** R9: preferencia `es-MX`, otra variante `es`, o nada. */
describe('R9: la selección de voz prefiere es-MX sin distinguir mayúsculas', () => {
  test('es-MX gana aunque haya otras voces españolas', () => {
    const voices = [
      { name: 'Google español', lang: 'es-ES' },
      { name: 'Mónica', lang: 'ES-MX' },
      { name: 'English', lang: 'en-US' },
    ];
    assert.deepEqual(selectVoice(voices), { name: 'Mónica', lang: 'ES-MX' });
  });

  test('sin es-MX usa otra variante de español', () => {
    assert.deepEqual(
      selectVoice([{ name: 'English', lang: 'en-US' }, { name: 'Jorge', lang: 'es-US' }]),
      { name: 'Jorge', lang: 'es-US' },
    );
  });

  test('sin español devuelve nulo para degradar a sonido', () => {
    assert.equal(selectVoice([{ name: 'English', lang: 'en-US' }]), null);
    assert.equal(selectVoice([]), null);
  });
});
