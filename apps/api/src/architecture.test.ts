import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { globSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const srcDir = fileURLToPath(new URL('.', import.meta.url));

/** Especificadores importados por un archivo TypeScript (estáticos, dinámicos y re-exports). */
export function importSpecifiers(source: string): string[] {
  const patterns = [
    /\bimport\s+(?:type\s+)?[^'"]*?\bfrom\s*['"]([^'"]+)['"]/g,
    /\bexport\s+(?:type\s+)?[^'"]*?\bfrom\s*['"]([^'"]+)['"]/g,
    /\bimport\s*['"]([^'"]+)['"]/g,
    /\bimport\s*\(\s*['"]([^'"]+)['"]\s*\)/g,
  ];
  return patterns.flatMap((re) => [...source.matchAll(re)].map((m) => m[1] ?? ''));
}

/** Motivo por el que un import está prohibido en domain/application, o null si está permitido. */
export function forbiddenReason(specifier: string): string | null {
  if (specifier === 'hono' || specifier.startsWith('hono/')) return 'framework HTTP (hono)';
  if (specifier.startsWith('@hono/')) return 'framework HTTP (@hono/*)';
  if (specifier === 'pg' || specifier.startsWith('pg/')) return 'driver de Postgres (pg)';
  if (specifier.split('/').includes('infrastructure')) return 'capa infrastructure';
  return null;
}

const innerLayerFiles = (): string[] => globSync('**/{domain,application}/**/*.ts', { cwd: srcDir }).sort();

describe('R8: domain y application no importan hono, pg ni infrastructure', () => {
  test('el detector reconoce cada tipo de import prohibido', () => {
    const sample = [
      "import { Hono } from 'hono';",
      "import type { Context } from 'hono';",
      "import { serve } from '@hono/node-server';",
      "import pg from 'pg';",
      "export { X } from '../infrastructure/x.ts';",
      "const m = await import('../../health/infrastructure/y.ts');",
      "import '../infrastructure/side-effect.ts';",
    ].join('\n');
    const reasons = importSpecifiers(sample).map(forbiddenReason);
    assert.equal(reasons.length, 7);
    assert.ok(
      reasons.every((r) => r !== null),
      JSON.stringify(reasons),
    );
  });

  test('permite imports del propio domain y de node:', () => {
    const sample = "import type { P } from '../domain/p.ts';\nimport { setTimeout } from 'node:timers';";
    assert.deepEqual(importSpecifiers(sample).map(forbiddenReason), [null, null]);
  });

  test('el módulo health tiene archivos en domain y application', () => {
    const files = innerLayerFiles();
    assert.ok(
      files.some((f) => f.includes(`health${path.sep}domain${path.sep}`)),
      files.join(', '),
    );
    assert.ok(
      files.some((f) => f.includes(`health${path.sep}application${path.sep}`)),
      files.join(', '),
    );
  });

  test('ningún archivo de domain/ ni application/ tiene imports prohibidos', () => {
    const violations = innerLayerFiles().flatMap((file) =>
      importSpecifiers(readFileSync(path.join(srcDir, file), 'utf8')).flatMap((specifier) => {
        const reason = forbiddenReason(specifier);
        return reason ? [`${file} → '${specifier}' (${reason})`] : [];
      }),
    );
    assert.deepEqual(violations, []);
  });
});

describe('R10 (#23): el detector trata @/ como una ruta interna de la app', () => {
  test('detecta @/<módulo>/infrastructure/… igual que la ruta relativa', () => {
    const sample = [
      "import { X } from '../infrastructure/x.ts';",
      "import { X } from '@/health/infrastructure/x.ts';",
      "export { Y } from '@/health/infrastructure/y.ts';",
      "const m = await import('@/health/infrastructure/z.ts');",
      "import '@/health/infrastructure/side-effect.ts';",
    ].join('\n');
    const reasons = importSpecifiers(sample).map(forbiddenReason);
    assert.equal(reasons.length, 5);
    assert.ok(
      reasons.every((r) => r === 'capa infrastructure'),
      JSON.stringify(reasons),
    );
  });

  test('permite @/<módulo>/domain/… igual que ../domain/…', () => {
    const sample = "import type { P } from '../domain/p.ts';\nimport type { Q } from '@/health/domain/q.ts';";
    assert.deepEqual(importSpecifiers(sample).map(forbiddenReason), [null, null]);
  });

  test('@/ no se confunde con @hono/…', () => {
    assert.equal(forbiddenReason('@/health/domain/hono.ts'), null);
    assert.equal(forbiddenReason('@hono/node-server'), 'framework HTTP (@hono/*)');
  });
});
