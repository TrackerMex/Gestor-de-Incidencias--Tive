import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { CONFIG_ENV_VARS, ConfigError, loadDashboardExportConfig } from './config.ts';

/** R5: tope de exportación configurable con defecto 5000. */
describe('R5: loadDashboardExportConfig lee EXPORT_MAX_ROWS', () => {
  test('defecto 5000 sin variable', () => {
    assert.deepEqual(loadDashboardExportConfig({}), { maxRows: 5000 });
  });

  test('respeta un valor personalizado', () => {
    assert.deepEqual(loadDashboardExportConfig({ EXPORT_MAX_ROWS: '100' }), { maxRows: 100 });
  });

  test('rechaza valores inválidos nombrando la variable', () => {
    for (const raw of ['cero', '0', '-1', '1.5']) {
      assert.throws(
        () => loadDashboardExportConfig({ EXPORT_MAX_ROWS: raw }),
        (error: unknown) => {
          assert.ok(error instanceof ConfigError);
          assert.match(error.message, /EXPORT_MAX_ROWS/);
          return true;
        },
      );
    }
  });

  test('la variable está registrada en CONFIG_ENV_VARS', () => {
    assert.ok((CONFIG_ENV_VARS as readonly string[]).includes('EXPORT_MAX_ROWS'));
  });
});
