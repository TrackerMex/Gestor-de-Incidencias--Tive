import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { CONFIG_ENV_VARS, ConfigError, loadAnalyticsConfig } from './config.ts';

/** R5: umbral de reincidentes configurable con defecto 3. */
describe('R5: loadAnalyticsConfig lee ANALYTICS_REPEAT_THRESHOLD', () => {
  test('defecto 3 sin variable', () => {
    assert.deepEqual(loadAnalyticsConfig({}), { repeatThreshold: 3 });
  });

  test('respeta un valor personalizado', () => {
    assert.deepEqual(loadAnalyticsConfig({ ANALYTICS_REPEAT_THRESHOLD: '5' }), { repeatThreshold: 5 });
  });

  test('rechaza valores inválidos nombrando la variable', () => {
    for (const raw of ['cero', '1', '0', '-2', '2.5']) {
      assert.throws(
        () => loadAnalyticsConfig({ ANALYTICS_REPEAT_THRESHOLD: raw }),
        (error: unknown) => {
          assert.ok(error instanceof ConfigError);
          assert.match(error.message, /ANALYTICS_REPEAT_THRESHOLD/);
          return true;
        },
      );
    }
  });

  test('la variable está registrada en CONFIG_ENV_VARS', () => {
    assert.ok((CONFIG_ENV_VARS as readonly string[]).includes('ANALYTICS_REPEAT_THRESHOLD'));
  });
});
