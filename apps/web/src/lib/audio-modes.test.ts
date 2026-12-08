import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { DEFAULT_AUDIO_MODE, modeAllows, parseAudioMode } from './audio-modes.ts';

/** R5: matriz de cuatro modos con persistencia y valor inicial «Todas». */
describe('R5: el selector persiste la modalidad y filtra por severidad', () => {
  test('modo inicial Todas; inválido o ausente vuelve a Todas', () => {
    assert.equal(DEFAULT_AUDIO_MODE, 'all');
    assert.equal(parseAudioMode(null), 'all');
    assert.equal(parseAudioMode(''), 'all');
    assert.equal(parseAudioMode('fuerte'), 'all');
    assert.equal(parseAudioMode('TODAS'), 'all');
  });

  test('matriz de elegibilidad por severidad', () => {
    assert.deepEqual(
      (['all', 'critical-relevant', 'critical', 'muted'] as const).map((mode) =>
        (['critica', 'relevante', 'ordinaria'] as const).map((severity) => modeAllows(mode, severity)),
      ),
      [
        [true, true, true],
        [true, true, false],
        [true, false, false],
        [false, false, false],
      ],
    );
  });

  test('valores válidos con espacios se aceptan', () => {
    assert.equal(parseAudioMode(' muted '), 'muted');
    assert.equal(parseAudioMode('critical'), 'critical');
    assert.equal(parseAudioMode('critical-relevant'), 'critical-relevant');
    assert.equal(parseAudioMode('all'), 'all');
  });
});
