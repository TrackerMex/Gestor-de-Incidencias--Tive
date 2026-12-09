import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { CONFIG_ENV_VARS, ConfigError, loadReconciliationConfig } from './config.ts';

describe('R6: loadReconciliationConfig lee las variables RECONCILIATION_*', () => {
  test('aplica los defectos (habilitada, 15 min, solape 30, histórico 24 h, tope 5, reintento 60)', () => {
    assert.deepEqual(loadReconciliationConfig({}), {
      enabled: true,
      intervalMs: 900_000,
      overlapMinutes: 30,
      initialLookbackHours: 24,
      maxShipmentFailures: 5,
      parkedRetryMinutes: 60,
    });
  });

  test('respeta valores personalizados válidos', () => {
    assert.deepEqual(
      loadReconciliationConfig({
        RECONCILIATION_ENABLED: 'false',
        RECONCILIATION_INTERVAL_MS: '60000',
        RECONCILIATION_OVERLAP_MINUTES: '10',
        RECONCILIATION_INITIAL_LOOKBACK_HOURS: '48',
        RECONCILIATION_MAX_SHIPMENT_FAILURES: '3',
        RECONCILIATION_PARKED_RETRY_MINUTES: '120',
      }),
      {
        enabled: false,
        intervalMs: 60_000,
        overlapMinutes: 10,
        initialLookbackHours: 48,
        maxShipmentFailures: 3,
        parkedRetryMinutes: 120,
      },
    );
  });

  test('valores inválidos lanzan ConfigError nombrando la variable, sin valores', () => {
    const cases: Array<{ name: string; env: Record<string, string>; leaks?: string }> = [
      { name: 'RECONCILIATION_ENABLED', env: { RECONCILIATION_ENABLED: 'quizas' }, leaks: 'quizas' },
      { name: 'RECONCILIATION_INTERVAL_MS', env: { RECONCILIATION_INTERVAL_MS: 'pronto' }, leaks: 'pronto' },
      { name: 'RECONCILIATION_INTERVAL_MS', env: { RECONCILIATION_INTERVAL_MS: '0' } },
      { name: 'RECONCILIATION_OVERLAP_MINUTES', env: { RECONCILIATION_OVERLAP_MINUTES: '-1' } },
      { name: 'RECONCILIATION_OVERLAP_MINUTES', env: { RECONCILIATION_OVERLAP_MINUTES: '1.5' } },
      { name: 'RECONCILIATION_INITIAL_LOOKBACK_HOURS', env: { RECONCILIATION_INITIAL_LOOKBACK_HOURS: '0' } },
      { name: 'RECONCILIATION_MAX_SHIPMENT_FAILURES', env: { RECONCILIATION_MAX_SHIPMENT_FAILURES: '0' } },
      {
        name: 'RECONCILIATION_MAX_SHIPMENT_FAILURES',
        env: { RECONCILIATION_MAX_SHIPMENT_FAILURES: 'muchos' },
        leaks: 'muchos',
      },
      { name: 'RECONCILIATION_PARKED_RETRY_MINUTES', env: { RECONCILIATION_PARKED_RETRY_MINUTES: '0' } },
      {
        name: 'RECONCILIATION_PARKED_RETRY_MINUTES',
        env: { RECONCILIATION_PARKED_RETRY_MINUTES: 'cada-tanto' },
        leaks: 'cada-tanto',
      },
    ];
    for (const { name, env, leaks } of cases) {
      assert.throws(
        () => loadReconciliationConfig(env),
        (error: unknown) => {
          assert.ok(error instanceof ConfigError);
          assert.match(error.message, new RegExp(name));
          if (leaks !== undefined) assert.ok(!error.message.includes(leaks));
          return true;
        },
        name,
      );
    }
  });

  test('las seis variables están registradas en CONFIG_ENV_VARS', () => {
    for (const name of [
      'RECONCILIATION_ENABLED',
      'RECONCILIATION_INTERVAL_MS',
      'RECONCILIATION_OVERLAP_MINUTES',
      'RECONCILIATION_INITIAL_LOOKBACK_HOURS',
      'RECONCILIATION_MAX_SHIPMENT_FAILURES',
      'RECONCILIATION_PARKED_RETRY_MINUTES',
    ]) {
      assert.ok((CONFIG_ENV_VARS as readonly string[]).includes(name), name);
    }
  });
});
