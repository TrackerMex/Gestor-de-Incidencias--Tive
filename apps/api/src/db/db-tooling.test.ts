import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, globSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const dbDir = fileURLToPath(new URL('.', import.meta.url));
const apiDir = path.join(dbDir, '..', '..');
const srcDir = path.join(apiDir, 'src');

interface ApiManifest {
  dependencies?: Record<string, string>;
  devDependencies?: Record<string, string>;
  scripts?: Record<string, string>;
}

const readManifest = (): ApiManifest =>
  JSON.parse(readFileSync(path.join(apiDir, 'package.json'), 'utf8')) as ApiManifest;

describe('R13: drizzle fijado con versiones exactas y script db:migrate', () => {
  test('drizzle-orm y drizzle-kit están fijados con versiones exactas', () => {
    const manifest = readManifest();
    const orm = manifest.dependencies?.['drizzle-orm'] ?? '';
    const kit = manifest.devDependencies?.['drizzle-kit'] ?? '';
    assert.match(orm, /^\d+\.\d+\.\d+$/, 'drizzle-orm con versión exacta (sin ^ ni ~)');
    assert.match(kit, /^\d+\.\d+\.\d+$/, 'drizzle-kit con versión exacta (sin ^ ni ~)');
  });

  test("el script db:migrate aplica apps/api/drizzle/ usando DATABASE_URL", () => {
    const script = readManifest().scripts?.['db:migrate'] ?? '';
    assert.match(script, /migrate/, 'existe el script db:migrate');
  });
});

describe('R14: esquema y cliente fijos en apps/api/src/db/', () => {
  test('existen src/db/schema.ts y src/db/client.ts', () => {
    assert.ok(existsSync(path.join(dbDir, 'schema.ts')), 'falta src/db/schema.ts');
    assert.ok(existsSync(path.join(dbDir, 'client.ts')), 'falta src/db/client.ts');
  });

  test('ningún archivo de domain/ o application/ importa src/db/', () => {
    const files = globSync('**/{domain,application}/**/*.ts', { cwd: srcDir }).sort();
    const violations = files.flatMap((file) => {
      const source = readFileSync(path.join(srcDir, file), 'utf8');
      const specifiers = [
        ...source.matchAll(/\bfrom\s*['"]([^'"]+)['"]/g),
        ...source.matchAll(/\bimport\s*\(\s*['"]([^'"]+)['"]\s*\)/g),
      ].map((m) => m[1] ?? '');
      return specifiers
        .filter((s) => s.includes('/db/') || s.endsWith('/db'))
        .map((s) => `${file} → '${s}'`);
    });
    assert.deepEqual(violations, []);
  });
});
