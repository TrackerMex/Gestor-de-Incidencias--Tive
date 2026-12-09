import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { CONFIG_ENV_VARS, ConfigError, loadAuthConfig, loadSeedAdminConfig } from './config.ts';

describe('R8: loadAuthConfig lee la configuración de sesión', () => {
  test('sin variables usa defecto 12 h y secreto ausente', () => {
    assert.deepEqual(loadAuthConfig({}), { sessionSecret: undefined, sessionTtlHours: 12 });
  });

  test('respeta AUTH_SESSION_SECRET válido y AUTH_SESSION_TTL_HOURS', () => {
    const secret = 'x'.repeat(32);
    assert.deepEqual(loadAuthConfig({ AUTH_SESSION_SECRET: secret, AUTH_SESSION_TTL_HOURS: '1' }), {
      sessionSecret: secret,
      sessionTtlHours: 1,
    });
  });

  test('secreto corto o TTL inválido lanzan ConfigError nombrando la variable sin su valor', () => {
    assert.throws(
      () => loadAuthConfig({ AUTH_SESSION_SECRET: 'corto' }),
      (error: unknown) => {
        assert.ok(error instanceof ConfigError);
        assert.match(error.message, /AUTH_SESSION_SECRET/);
        assert.equal(error.message.includes('corto'), false);
        return true;
      },
    );
    for (const ttl of ['0', '-1', '1.5', 'pronto']) {
      assert.throws(
        () => loadAuthConfig({ AUTH_SESSION_TTL_HOURS: ttl }),
        (error: unknown) => {
          assert.ok(error instanceof ConfigError);
          assert.match(error.message, /AUTH_SESSION_TTL_HOURS/);
          return true;
        },
      );
    }
  });

  test('las variables de auth están en CONFIG_ENV_VARS', () => {
    for (const name of ['AUTH_SESSION_SECRET', 'AUTH_SESSION_TTL_HOURS', 'ADMIN_EMAIL', 'ADMIN_PASSWORD']) {
      assert.ok((CONFIG_ENV_VARS as readonly string[]).includes(name), `${name} falta en CONFIG_ENV_VARS`);
    }
  });
});

describe('R8: loadSeedAdminConfig lee las credenciales del admin inicial', () => {
  test('acepta email y contraseña válida de 8+ caracteres', () => {
    assert.deepEqual(loadSeedAdminConfig({ ADMIN_EMAIL: 'admin@example.com', ADMIN_PASSWORD: 'cambia-esto-ya' }), {
      adminEmail: 'admin@example.com',
      adminPassword: 'cambia-esto-ya',
    });
  });

  test('ausentes o inválidas lanzan ConfigError nombrando la variable sin su valor', () => {
    assert.throws(
      () => loadSeedAdminConfig({}),
      (error: unknown) => {
        assert.ok(error instanceof ConfigError);
        assert.match(error.message, /ADMIN_EMAIL/);
        return true;
      },
    );
    assert.throws(
      () => loadSeedAdminConfig({ ADMIN_EMAIL: 'admin@example.com' }),
      (error: unknown) => {
        assert.ok(error instanceof ConfigError);
        assert.match(error.message, /ADMIN_PASSWORD/);
        return true;
      },
    );
    assert.throws(
      () => loadSeedAdminConfig({ ADMIN_EMAIL: 'admin@example.com', ADMIN_PASSWORD: 'corta' }),
      (error: unknown) => {
        assert.ok(error instanceof ConfigError);
        assert.match(error.message, /ADMIN_PASSWORD/);
        assert.equal(error.message.includes('corta'), false);
        return true;
      },
    );
  });
});
