import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { ScryptPasswordHasher } from './scrypt-password-hasher.ts';

describe('R2: scrypt verifica contraseñas con comparación en tiempo constante', () => {
  test('hash redondo: verifica la correcta y rechaza otra', async () => {
    const hasher = new ScryptPasswordHasher();
    const hash = await hasher.hash('contraseña-secreta-123');
    assert.match(hash, /^scrypt\$/);
    assert.equal(await hasher.verify('contraseña-secreta-123', hash), true);
    assert.equal(await hasher.verify('otra-contraseña', hash), false);
    assert.equal(await hasher.verify('', hash), false);
  });

  test('sales aleatorias: el mismo password da hashes distintos', async () => {
    const hasher = new ScryptPasswordHasher();
    const first = await hasher.hash('repetida-12345678');
    const second = await hasher.hash('repetida-12345678');
    assert.notEqual(first, second);
    assert.equal(await hasher.verify('repetida-12345678', first), true);
    assert.equal(await hasher.verify('repetida-12345678', second), true);
  });

  test('hash malformado o ajeno no lanza y devuelve false', async () => {
    const hasher = new ScryptPasswordHasher();
    for (const bad of ['', 'no-es-un-hash', 'scrypt$1', 'scrypt$N=1$r=1$p=1$len=1$aa$bb']) {
      assert.equal(await hasher.verify('cualquiera-123', bad), false);
    }
  });
});
