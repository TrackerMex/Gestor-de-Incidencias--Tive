import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { HmacSessionService } from './hmac-session-service.ts';

const SECRET = 'secreto-de-sesion-de-32-bytes-minimo!!';
const NOW_MS = 1_000_000_000_000;

const service = (secret = SECRET, ttlSeconds = 3600, nowMs = NOW_MS): HmacSessionService =>
  new HmacSessionService({ secret, ttlSeconds, now: () => nowMs });

describe('R2: la sesión firmada se verifica en tiempo constante', () => {
  test('roundtrip emite sub y role, sin secreto en el token', () => {
    const issued = service().issue({ id: 'u-1', role: 'monitorista' });
    assert.equal(issued.maxAgeSeconds, 3600);
    assert.equal(issued.token.includes(SECRET), false);
    assert.deepEqual(service().verify(issued.token), { sub: 'u-1', role: 'monitorista' });
  });

  test('payload alterado, firma alterada o secreto distinto no verifican', () => {
    const { token } = service().issue({ id: 'u-1', role: 'admin' });
    const [payload, sig] = token.split('.');
    assert.ok(payload !== undefined && sig !== undefined);
    const flipFirst = payload[0] === 'a' ? 'b' : 'a';
    assert.equal(service().verify(`${flipFirst}${payload.slice(1)}.${sig}`), null);
    assert.equal(service().verify(`${payload}.${sig.slice(0, -2)}AA`), null);
    assert.equal(service().verify('sin-punto'), null);
    assert.equal(service().verify(''), null);
    assert.equal(service('otro-secreto-de-32-bytes-minimo!!').verify(token), null);
  });

  test('token expirado no verifica', () => {
    const { token } = service(SECRET, 3600, NOW_MS).issue({ id: 'u-1', role: 'admin' });
    assert.equal(service(SECRET, 3600, NOW_MS + 3600_000 + 1).verify(token), null);
    assert.notEqual(service(SECRET, 3600, NOW_MS + 3599_999).verify(token), null);
  });
});
