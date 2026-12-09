import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { ConfigError, loadAuthConfig, loadSeedAdminConfig } from '@/config/config.ts';
import { ScryptPasswordHasher } from './infrastructure/scrypt-password-hasher.ts';
import { HmacSessionService } from './infrastructure/hmac-session-service.ts';

const SECRET = 'r9-secreto-de-prueba-que-supera-32-chars!!';
const MARKER = 'SECRETO-MARCADOR-R9-xyz';

/** R9: ningún error, respuesta o registro del módulo auth incluye secretos. */
describe('R9: higiene de secretos en el módulo auth', () => {
  test('el hash scrypt no contiene la contraseña en claro y verifica sin filtrar', async () => {
    const hasher = new ScryptPasswordHasher();
    const password = `clave-${MARKER}-12345678`;
    const hash = await hasher.hash(password);
    assert.equal(hash.includes(password), false);
    assert.equal(hash.includes(MARKER), false);
    assert.equal(await hasher.verify(password, hash), true);
    assert.equal(await hasher.verify(`otra-${MARKER}-99999999`, hash), false);
  });

  test('el token de sesión no contiene el secreto HMAC ni la contraseña', () => {
    const sessions = new HmacSessionService({ secret: SECRET, ttlSeconds: 3600 });
    const { token } = sessions.issue({ id: 'u-1', role: 'admin' });
    assert.equal(token.includes(SECRET), false);
    assert.equal(token.includes(MARKER), false);
    assert.equal(sessions.verify('manipulado.token') === null, true);
  });

  test('ConfigError nombra la variable sin su valor', () => {
    assert.throws(
      () => loadAuthConfig({ AUTH_SESSION_SECRET: 'corto' }),
      (error: unknown) => {
        assert.ok(error instanceof ConfigError);
        assert.equal((error as Error).message.includes('corto'), false);
        return true;
      },
    );
    assert.throws(
      () => loadSeedAdminConfig({ ADMIN_EMAIL: 'admin@example.com', ADMIN_PASSWORD: 'corta' }),
      (error: unknown) => {
        assert.ok(error instanceof ConfigError);
        assert.match((error as Error).message, /ADMIN_PASSWORD/);
        assert.equal((error as Error).message.includes('corta'), false);
        return true;
      },
    );
  });
});
