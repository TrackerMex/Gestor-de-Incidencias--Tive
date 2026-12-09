import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { CONFIG_ENV_VARS, ConfigError, loadTiveConfig } from './config.ts';

const BASE_ENV = {
  TIVE_CLIENT_ID: 'tive-client-id-xyz',
  TIVE_CLIENT_SECRET: 'tive-client-secret-value',
  TIVE_ACCOUNT_ID: '123',
} as const;

describe('R1: loadTiveConfig lee credenciales de Tive solo del entorno recibido', () => {
  test('aplica valores y defectos (baseUrl, timeout 10000, margen 60)', () => {
    assert.deepEqual(loadTiveConfig({ ...BASE_ENV }), {
      clientId: 'tive-client-id-xyz',
      clientSecret: 'tive-client-secret-value',
      accountId: 123,
      baseUrl: 'https://api.tive.com/public/v3',
      timeoutMs: 10000,
      tokenRefreshMarginS: 60,
      readOnly: false,
    });
  });

  test('respeta baseUrl, timeout y margen personalizados (sin barra final)', () => {
    const config = loadTiveConfig({
      ...BASE_ENV,
      TIVE_API_BASE_URL: 'https://staging.example.com/tive/',
      TIVE_API_TIMEOUT_MS: '1500',
      TIVE_TOKEN_REFRESH_MARGIN_S: '10',
    });
    assert.equal(config.baseUrl, 'https://staging.example.com/tive');
    assert.equal(config.timeoutMs, 1500);
    assert.equal(config.tokenRefreshMarginS, 10);
  });

  test('variables obligatorias ausentes o inválidas lanzan ConfigError sin valores', () => {
    const cases: Array<[string, Record<string, string>]> = [
      ['TIVE_CLIENT_ID', { ...BASE_ENV, TIVE_CLIENT_ID: '' }],
      ['TIVE_CLIENT_SECRET', { ...BASE_ENV, TIVE_CLIENT_SECRET: '   ' }],
      ['TIVE_ACCOUNT_ID', { TIVE_CLIENT_ID: 'otro-id', TIVE_CLIENT_SECRET: 'otro-secreto' }],
      ['TIVE_ACCOUNT_ID', { ...BASE_ENV, TIVE_ACCOUNT_ID: 'cero' }],
      ['TIVE_ACCOUNT_ID', { ...BASE_ENV, TIVE_ACCOUNT_ID: '0' }],
      ['TIVE_ACCOUNT_ID', { ...BASE_ENV, TIVE_ACCOUNT_ID: '1.5' }],
      ['TIVE_API_BASE_URL', { ...BASE_ENV, TIVE_API_BASE_URL: 'no-es-url' }],
      ['TIVE_API_BASE_URL', { ...BASE_ENV, TIVE_API_BASE_URL: 'ftp://x/y' }],
      ['TIVE_API_TIMEOUT_MS', { ...BASE_ENV, TIVE_API_TIMEOUT_MS: 'pronto' }],
      ['TIVE_TOKEN_REFRESH_MARGIN_S', { ...BASE_ENV, TIVE_TOKEN_REFRESH_MARGIN_S: '-1' }],
    ];
    for (const [name, env] of cases) {
      assert.throws(
        () => loadTiveConfig(env),
        (error: unknown) => {
          assert.ok(error instanceof ConfigError);
          assert.match(error.message, new RegExp(name));
          for (const value of Object.values(env)) {
            if (value !== '') assert.equal(error.message.includes(value), false, `fuga de "${value}"`);
          }
          return true;
        },
      );
    }
  });

  test('las seis variables están en CONFIG_ENV_VARS', () => {
    for (const name of [
      'TIVE_CLIENT_ID',
      'TIVE_CLIENT_SECRET',
      'TIVE_ACCOUNT_ID',
      'TIVE_API_BASE_URL',
      'TIVE_API_TIMEOUT_MS',
      'TIVE_TOKEN_REFRESH_MARGIN_S',
    ]) {
      assert.ok((CONFIG_ENV_VARS as readonly string[]).includes(name), `${name} falta en CONFIG_ENV_VARS`);
    }
  });
});

test('A3: TIVE_READ_ONLY es false por defecto, admite true y rechaza valores inválidos', () => {
  assert.equal(loadTiveConfig(BASE_ENV).readOnly, false);
  assert.equal(loadTiveConfig({ ...BASE_ENV, TIVE_READ_ONLY: 'true' }).readOnly, true);
  assert.throws(() => loadTiveConfig({ ...BASE_ENV, TIVE_READ_ONLY: 'invalid' }), /TIVE_READ_ONLY/);
});
