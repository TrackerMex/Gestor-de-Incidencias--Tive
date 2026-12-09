import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { composeAnnouncement } from './announcement.ts';

/** R4: texto del aviso desde el resolvedor de #12, sin inventar valores. */
describe('R4: el anuncio usa severidad y etiqueta del resolvedor', () => {
  test('compone voz y texto con severidad, tipo y dispositivo', () => {
    assert.deepEqual(
      composeAnnouncement({
        severity: 'critica',
        alertTypeLabel: 'Temperatura alta',
        deviceId: 'dev-1',
      }),
      {
        text: 'Nueva incidencia Crítica. Temperatura alta. Dispositivo dev-1.',
        voiceText: 'Nueva incidencia Crítica. Temperatura alta. Dispositivo dev-1.',
      },
    );
  });

  test('sin tipo usa «Tipo no disponible»', () => {
    assert.equal(
      composeAnnouncement({ severity: 'relevante', alertTypeLabel: null, deviceId: 'dev-9' })?.text,
      'Nueva incidencia Relevante. Tipo no disponible. Dispositivo dev-9.',
    );
  });

  test('sin severidad no inventa valor y devuelve nulo para reintentar', () => {
    assert.equal(composeAnnouncement({ severity: null, alertTypeLabel: 'Temperatura alta', deviceId: 'dev-1' }), null);
  });

  test('ignora campos de severidad del payload: solo vale lo resuelto', () => {
    assert.equal(
      composeAnnouncement({
        severity: 'ordinaria',
        alertTypeLabel: 'X',
        deviceId: 'd',
        raw: { Severity: 'critica', severity: 'critica' },
      } as unknown as Parameters<typeof composeAnnouncement>[0])?.text,
      'Nueva incidencia Ordinaria. X. Dispositivo d.',
    );
  });
});
