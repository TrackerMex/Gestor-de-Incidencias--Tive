import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { selectVoice, resolveEffectiveVoice, parseVoiceUri } from './voice-select.ts';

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
      selectVoice([
        { name: 'English', lang: 'en-US' },
        { name: 'Jorge', lang: 'es-US' },
      ]),
      { name: 'Jorge', lang: 'es-US' },
    );
  });

  test('sin español devuelve nulo para degradar a sonido', () => {
    assert.equal(selectVoice([{ name: 'English', lang: 'en-US' }]), null);
    assert.equal(selectVoice([]), null);
  });
});

/** R6: la voz guardada manda; si desaparece, vuelve la automática. */
describe('R6: resolveEffectiveVoice usa la guardada o la automática', () => {
  const voices = [
    { name: 'Mónica', lang: 'es-MX', uri: 'monica' },
    { name: 'Jorge', lang: 'es-US', uri: 'jorge' },
  ];

  test('uri guardada existente gana sobre es-MX', () => {
    assert.deepEqual(resolveEffectiveVoice('jorge', voices), { name: 'Jorge', lang: 'es-US', uri: 'jorge' });
  });

  test('uri guardada ausente cae a la automática', () => {
    assert.deepEqual(resolveEffectiveVoice('otra-voz', voices)?.name, 'Mónica');
    assert.deepEqual(resolveEffectiveVoice(null, voices)?.name, 'Mónica');
  });

  test('parseVoiceUri solo acepta cadenas no vacías', () => {
    assert.equal(parseVoiceUri('  '), null);
    assert.equal(parseVoiceUri(null), null);
    assert.equal(parseVoiceUri('jorge'), 'jorge');
  });
});
