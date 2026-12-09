import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { formatWebhookIndicator } from './webhook-status-view.ts';
import type { WebhookStatusView } from './types.ts';

const viewOf = (overrides: Partial<WebhookStatusView> = {}): WebhookStatusView => ({
  status: 'online',
  lastWebhookAt: '2026-12-08T00:00:00.000Z',
  ageSeconds: 10,
  evaluatedAt: '2026-12-08T00:00:10.000Z',
  silenceThresholdSeconds: 900,
  ...overrides,
});

/** R10: textos del indicador por estado, con segundos y tono. */
describe('R10: el indicador muestra estado, edad y tono', () => {
  test('en línea con segundos y sin tono de alerta', () => {
    assert.deepEqual(formatWebhookIndicator(viewOf(), 12, false), {
      text: 'Webhook Tive en línea · último evento hace 12 s',
      tone: 'ok',
      absoluteMx: '2026-12-07 18:00:00',
    });
  });

  test('silencio en minutos con tono ámbar y edad conocida', () => {
    assert.deepEqual(formatWebhookIndicator(viewOf({ status: 'silent', ageSeconds: 1800 }), 1800, false), {
      text: 'Sin eventos del webhook hace 30 min',
      tone: 'warn',
      absoluteMx: '2026-12-07 18:00:00',
    });
  });

  test('sin envíos, en espera y desconocido usan sus textos', () => {
    assert.equal(
      formatWebhookIndicator(viewOf({ status: 'idle', ageSeconds: null, lastWebhookAt: null }), 0, false)?.text,
      'Webhook Tive · sin envíos activos',
    );
    assert.equal(
      formatWebhookIndicator(viewOf({ status: 'waiting', ageSeconds: null, lastWebhookAt: null }), 0, false)?.text,
      'Webhook Tive · esperando eventos',
    );
    const unknown = formatWebhookIndicator(
      viewOf({ status: 'unknown', ageSeconds: 120, lastWebhookAt: '2026-12-08T00:00:00.000Z' }),
      120,
      false,
    );
    assert.equal(unknown?.text, 'Estado del webhook no disponible');
    assert.equal(unknown?.tone, 'bad');
    assert.equal(unknown?.absoluteMx, '2026-12-07 18:00:00');
    assert.equal(formatWebhookIndicator(null, 0, false), null);
  });

  test('desconectado añade marca de desactualizado', () => {
    const shown = formatWebhookIndicator(viewOf(), 12, true);
    assert.ok(shown?.text.includes('desactualizado'));
  });

  test('la hora absoluta va en America/Mexico_City aunque el navegador no', () => {
    const shown = formatWebhookIndicator(viewOf({ lastWebhookAt: '2026-12-01T00:30:00.000Z' }), 0, false);
    assert.equal(shown?.absoluteMx, '2026-11-30 18:30:00');
  });
});
