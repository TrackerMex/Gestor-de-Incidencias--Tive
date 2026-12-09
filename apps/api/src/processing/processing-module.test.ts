import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, globSync, readFileSync, statSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const srcDir = fileURLToPath(new URL('..', import.meta.url));

/** Especificadores importados (estáticos y dinámicos), como en `architecture.test.ts`. */
const importSpecifiers = (source: string): string[] => {
  const patterns = [
    /\bimport\s+(?:type\s+)?[^'"]*?\bfrom\s*['"]([^'"]+)['"]/g,
    /\bexport\s+(?:type\s+)?[^'"]*?\bfrom\s*['"]([^'"]+)['"]/g,
    /\bimport\s*['"]([^'"]+)['"]/g,
    /\bimport\s*\(\s*['"]([^'"]+)['"]\s*\)/g,
  ];
  return patterns.flatMap((re) => [...source.matchAll(re)].map((m) => m[1] ?? ''));
};

const forbiddenReason = (specifier: string): string | null => {
  if (specifier === 'hono' || specifier.startsWith('hono/')) return 'framework HTTP (hono)';
  if (specifier.startsWith('@hono/')) return 'framework HTTP (@hono/*)';
  if (specifier === 'pg' || specifier.startsWith('pg/')) return 'driver de Postgres (pg)';
  if (specifier.split('/').includes('infrastructure')) return 'capa infrastructure';
  return null;
};

const moduleInnerFiles = (module: string): string[] =>
  globSync(`${module}/{domain,application}/**/*.ts`, { cwd: srcDir }).sort();

describe('R13: processing/ e incidents/ tienen capas limpias', () => {
  test('ambos módulos existen con domain/, application/ e infrastructure/', () => {
    for (const module of ['processing', 'incidents']) {
      for (const layer of ['domain', 'application', 'infrastructure']) {
        assert.ok(statSync(path.join(srcDir, module, layer)).isDirectory(), `${module}/${layer}`);
      }
      assert.ok(moduleInnerFiles(module).length > 0, `${module} sin archivos en domain/application`);
    }
    assert.ok(existsSync(path.join(srcDir, 'processing', 'domain', 'worker-event.ts')));
    assert.ok(existsSync(path.join(srcDir, 'incidents', 'domain', 'incident-lifecycle.ts')));
  });

  test('ningún archivo de domain/ ni application/ de ambos módulos tiene imports prohibidos', () => {
    const violations = ['processing', 'incidents'].flatMap((module) =>
      moduleInnerFiles(module).flatMap((file) =>
        importSpecifiers(readFileSync(path.join(srcDir, file), 'utf8')).flatMap((specifier) => {
          const reason = forbiddenReason(specifier);
          return reason !== null ? [`${file} → '${specifier}' (${reason})`] : [];
        }),
      ),
    );
    assert.deepEqual(violations, []);
  });
});

describe('R10 (#23): el detector de processing/ trata @/ como una ruta interna de la app', () => {
  test('detecta @/<módulo>/infrastructure/… igual que la ruta relativa', () => {
    const sample = [
      "import { X } from '../infrastructure/x.ts';",
      "import { X } from '@/processing/infrastructure/x.ts';",
      "export { Y } from '@/incidents/infrastructure/y.ts';",
      "const m = await import('@/processing/infrastructure/z.ts');",
    ].join('\n');
    const reasons = importSpecifiers(sample).map(forbiddenReason);
    assert.equal(reasons.length, 4);
    assert.ok(
      reasons.every((r) => r === 'capa infrastructure'),
      JSON.stringify(reasons),
    );
  });

  test('permite @/<módulo>/domain/… igual que ../domain/…, y @/ no se confunde con @hono/…', () => {
    const sample = "import type { P } from '../domain/p.ts';\nimport type { Q } from '@/processing/domain/q.ts';";
    assert.deepEqual(importSpecifiers(sample).map(forbiddenReason), [null, null]);
    assert.equal(forbiddenReason('@hono/node-server'), 'framework HTTP (@hono/*)');
  });
});
