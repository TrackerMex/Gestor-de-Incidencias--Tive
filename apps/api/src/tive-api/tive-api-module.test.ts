import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, globSync, readFileSync, statSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const moduleDir = fileURLToPath(new URL('.', import.meta.url));

const domainFiles = (): string[] => globSync('domain/*.ts', { cwd: moduleDir }).sort();

/** Especificadores importados (estáticos y dinámicos), como en `architecture.test.ts`. */
const importSpecifiers = (source: string): string[] => {
  const patterns = [
    /\bimport\s+(?:type\s+)?[^'"]*?\bfrom\s*['"]([^'"]+)['"]/g,
    /\bimport\s*\(\s*['"]([^'"]+)['"]\s*\)/g,
  ];
  return patterns.flatMap((re) => [...source.matchAll(re)].map((m) => m[1] ?? ''));
};

const isForbidden = (specifier: string): boolean =>
  specifier === 'hono' ||
  specifier.startsWith('hono/') ||
  specifier.startsWith('@hono/') ||
  specifier === 'pg' ||
  specifier.startsWith('pg/') ||
  specifier.split('/').includes('infrastructure') ||
  (!specifier.startsWith('.') && !specifier.startsWith('node:'));

describe('R12: tive-api/ es un módulo sin application/, con domain puro', () => {
  test('existen domain/ e infrastructure/ y no existe application/', () => {
    assert.ok(statSync(path.join(moduleDir, 'domain')).isDirectory());
    assert.ok(statSync(path.join(moduleDir, 'infrastructure')).isDirectory());
    assert.equal(existsSync(path.join(moduleDir, 'application')), false);
  });

  test('domain/ declara el puerto, los tipos y los errores', () => {
    const files = domainFiles();
    for (const name of ['tive-api-client.ts', 'tive-types.ts', 'tive-errors.ts']) {
      assert.ok(files.some((f) => f.endsWith(`/${name}`) || f === name), files.join(', '));
    }
  });

  test('domain/ no importa HTTP, ORM, infrastructure ni dependencias externas', () => {
    const violations = domainFiles().flatMap((file) => {
      const source = readFileSync(path.join(moduleDir, file), 'utf8');
      return importSpecifiers(source)
        .filter(isForbidden)
        .map((specifier) => `${file} → '${specifier}'`);
    });
    assert.deepEqual(violations, []);
  });
});
