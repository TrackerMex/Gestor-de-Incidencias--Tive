import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { repoRoot } from './workspace.ts';

const compose = (): string => readFileSync(path.join(repoRoot, 'docker-compose.yml'), 'utf8');

/** Nombres de servicio: claves con 2 espacios de sangría bajo `services:`. */
function serviceNames(yaml: string): string[] {
  const block = /^services:\n((?:[ \t].*\n|\n)*)/m.exec(yaml)?.[1] ?? '';
  return [...block.matchAll(/^ {2}([\w-]+):/gm)].map((m) => m[1] ?? '');
}

describe('R3: docker-compose.yml declara un único Postgres 18 con healthcheck', () => {
  test('hay un único servicio y usa la imagen postgres:18', () => {
    const yaml = compose();
    assert.deepEqual(serviceNames(yaml), ['postgres']);
    assert.match(yaml, /^\s+image:\s*['"]?postgres:18['"]?\s*$/m);
  });

  test('el healthcheck usa pg_isready', () => {
    assert.match(compose(), /healthcheck:[\s\S]*pg_isready/);
  });

  test('las credenciales se interpolan desde .env, no están fijas', () => {
    const yaml = compose();
    for (const name of ['POSTGRES_USER', 'POSTGRES_PASSWORD', 'POSTGRES_DB']) {
      assert.match(yaml, new RegExp(`${name}:\\s*\\$\\{${name}[:?}]`), name);
    }
  });

  test('publica el puerto 5432 del host y guarda los datos en un volumen nombrado', () => {
    const yaml = compose();
    assert.match(yaml, /['"]?5432:5432['"]?/);
    const volume = /^\s+-\s*([\w-]+):\/var\/lib\/postgresql/m.exec(yaml)?.[1];
    assert.ok(volume, 'el servicio monta un volumen en /var/lib/postgresql');
    assert.match(yaml, new RegExp(`^volumes:\\n\\s+${volume}:`, 'm'));
  });

  test('.env.example define las credenciales que usa Compose', () => {
    const example = readFileSync(path.join(repoRoot, '.env.example'), 'utf8');
    for (const name of ['POSTGRES_USER', 'POSTGRES_PASSWORD', 'POSTGRES_DB']) {
      assert.match(example, new RegExp(`^${name}=\\S+`, 'm'), name);
    }
  });
});
