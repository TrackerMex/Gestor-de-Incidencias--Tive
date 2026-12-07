import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { PostgresDatabaseHealthProbe } from './postgres-database-health-probe.ts';

// R13: sin DATABASE_URL el `pnpm test` unitario tardaba ~60 s porque pg,
// con connectionString vacía (credenciales por defecto, sin password),
// deja un socket vivo tras fallar la autenticación contra un Postgres
// alcanzable, y `Pool.end()` no lo destruye. La sonda falla rápido en el
// constructor en lugar de abrir un pool que deja handles vivos.

describe('R13: la sonda rechaza connectionString vacía sin abrir conexiones', () => {
  test('el constructor lanza con connectionString vacía', () => {
    assert.throws(
      () => new PostgresDatabaseHealthProbe({ connectionString: '', timeoutMs: 2000 }),
      /connectionString/,
    );
  });

  test('el constructor lanza con connectionString en blanco', () => {
    assert.throws(
      () => new PostgresDatabaseHealthProbe({ connectionString: '   ', timeoutMs: 2000 }),
      /connectionString/,
    );
  });
});
