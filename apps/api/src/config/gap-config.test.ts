import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { CONFIG_ENV_VARS, ConfigError, loadGapConfig } from './config.ts';

/** R1: umbrales de #8 en milisegundos con valores iniciales aprobados. */
describe('R1: loadGapConfig lee los umbrales GAP_*', () => {
  test('aplica los defectos (15 min, 30 s, 5 min, 15 min, 2 min)', () => {
    assert.deepEqual(loadGapConfig({}), {
      webhookSilenceMs: 900_000,
      evaluationIntervalMs: 30_000,
      deviceGraceMs: 300_000,
      contextMaxAgeMs: 900_000,
      triggerCooldownMs: 120_000,
    });
  });

  test('respeta valores explícitos y margen cero', () => {
    assert.deepEqual(
      loadGapConfig({
        GAP_WEBHOOK_SILENCE_MS: '60000',
        GAP_EVALUATION_INTERVAL_MS: '10000',
        GAP_DEVICE_GRACE_MS: '0',
        GAP_CONTEXT_MAX_AGE_MS: '60000',
        GAP_TRIGGER_COOLDOWN_MS: '5000',
      }),
      {
        webhookSilenceMs: 60_000,
        evaluationIntervalMs: 10_000,
        deviceGraceMs: 0,
        contextMaxAgeMs: 60_000,
        triggerCooldownMs: 5_000,
      },
    );
  });

  test('rechaza no enteros, negativos, cero donde no cabe y más de 2^31-1', () => {
    const cases: Array<[string, Record<string, string>]> = [
      ['GAP_WEBHOOK_SILENCE_MS', { GAP_WEBHOOK_SILENCE_MS: 'pronto' }],
      ['GAP_WEBHOOK_SILENCE_MS', { GAP_WEBHOOK_SILENCE_MS: '0' }],
      ['GAP_WEBHOOK_SILENCE_MS', { GAP_WEBHOOK_SILENCE_MS: '-1' }],
      ['GAP_WEBHOOK_SILENCE_MS', { GAP_WEBHOOK_SILENCE_MS: '1.5' }],
      ['GAP_WEBHOOK_SILENCE_MS', { GAP_WEBHOOK_SILENCE_MS: '2147483648' }],
      ['GAP_EVALUATION_INTERVAL_MS', { GAP_EVALUATION_INTERVAL_MS: '0' }],
      ['GAP_DEVICE_GRACE_MS', { GAP_DEVICE_GRACE_MS: '-1' }],
      ['GAP_DEVICE_GRACE_MS', { GAP_DEVICE_GRACE_MS: '2147483648' }],
      ['GAP_CONTEXT_MAX_AGE_MS', { GAP_CONTEXT_MAX_AGE_MS: '0' }],
      ['GAP_TRIGGER_COOLDOWN_MS', { GAP_TRIGGER_COOLDOWN_MS: '0' }],
    ];
    for (const [name, env] of cases) {
      assert.throws(
        () => loadGapConfig(env),
        (error: unknown) => {
          assert.ok(error instanceof ConfigError);
          assert.match(error.message, new RegExp(name));
          return true;
        },
        name,
      );
    }
  });

  test('acepta el máximo entero de 32 bits', () => {
    const config = loadGapConfig({ GAP_WEBHOOK_SILENCE_MS: '2147483647' });
    assert.equal(config.webhookSilenceMs, 2147483647);
  });

  test('las cinco variables están registradas en CONFIG_ENV_VARS', () => {
    for (const name of [
      'GAP_WEBHOOK_SILENCE_MS',
      'GAP_EVALUATION_INTERVAL_MS',
      'GAP_DEVICE_GRACE_MS',
      'GAP_CONTEXT_MAX_AGE_MS',
      'GAP_TRIGGER_COOLDOWN_MS',
    ]) {
      assert.ok((CONFIG_ENV_VARS as readonly string[]).includes(name), name);
    }
  });
});
