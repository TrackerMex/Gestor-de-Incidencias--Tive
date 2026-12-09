import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { decideVoiceTest, VOICE_TEST_PHRASE } from './voice-preview.ts';

/** R7: «Probar voz» solo como gesto, con frase fija y sin tocar avisos. */
describe('R7: decideVoiceTest habla solo libre y con voz, o informa el motivo', () => {
  const ready = {
    mode: 'all' as const,
    audioOn: true,
    supported: true,
    voice: { name: 'Mónica', lang: 'es-MX' },
    busy: false,
  };

  test('libre y con voz pronuncia la frase fija con su idioma', () => {
    assert.deepEqual(decideVoiceTest(ready), {
      kind: 'speak',
      text: VOICE_TEST_PHRASE,
      lang: 'es-MX',
    });
  });

  test('silenciado o sin activar informa sin hablar', () => {
    assert.equal(decideVoiceTest({ ...ready, mode: 'muted' as const }).kind, 'note');
    assert.equal(decideVoiceTest({ ...ready, audioOn: false }).kind, 'note');
  });

  test('sin voz o sin síntesis informa sin hablar', () => {
    assert.equal(decideVoiceTest({ ...ready, supported: false }).kind, 'note');
    assert.equal(decideVoiceTest({ ...ready, voice: null }).kind, 'note');
  });

  test('reproducción en curso informa sin encolar', () => {
    assert.equal(decideVoiceTest({ ...ready, busy: true }).kind, 'note');
  });
});
