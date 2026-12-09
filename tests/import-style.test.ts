import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { globSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { repoRoot } from './workspace.ts';

// R8 (#23): las importaciones entre carpetas usan `@/`; las de `./` se quedan relativas.
// Excepción 1: `apps/web/tests` → `apps/api/src` (entre apps) se queda relativa.
// Excepción 2: el cierre web de la API (lo que `apps/web/tests` importa de `apps/api/src`, directa o
// indirectamente) se comprueba también con el tsconfig de la web, donde `@/` es `apps/web/src`, así
// que sus archivos conservan las importaciones relativas y no pueden usar `@/`.

const API_SRC = path.join('apps', 'api', 'src');
const WEB_SRC = path.join('apps', 'web', 'src');
const WEB_TESTS = path.join('apps', 'web', 'tests');

/** Carpetas que recorre la regla, con el `src/` hacia el que resuelve `@/` en cada una. */
const SCANNED = [
  { dir: API_SRC, src: API_SRC, glob: '**/*.ts' },
  { dir: WEB_SRC, src: WEB_SRC, glob: '**/*.{ts,svelte}' },
  { dir: WEB_TESTS, src: WEB_SRC, glob: '**/*.ts' },
];

const IMPORT_PATTERNS = [
  /import\s+(?:type\s+)?[^'"]*?\bfrom\s*['"]([^'"]+)['"]/y,
  /export\s+(?:type\s+)?[^'"]*?\bfrom\s*['"]([^'"]+)['"]/y,
  /import\s*['"]([^'"]+)['"]/y,
  /import\s*\(\s*['"]([^'"]+)['"]\s*\)/y,
];

/** Posiciones de `import`/`export` que están en código: fuera de cadenas y de comentarios de línea. */
function keywordsInCode(source: string): number[] {
  const offsets: number[] = [];
  let lineStart = 0;
  for (const line of source.split('\n')) {
    let quote: string | null = null;
    for (let i = 0; i < line.length; i += 1) {
      const ch = line[i];
      if (quote !== null) {
        if (ch === '\\') i += 1;
        else if (ch === quote) quote = null;
      } else if (ch === '/' && line[i + 1] === '/') {
        break;
      } else if (ch === "'" || ch === '"' || ch === '`') {
        quote = ch;
      } else if (
        (line.startsWith('import', i) || line.startsWith('export', i)) &&
        !/[\w$.]/.test(line[i - 1] ?? '') &&
        !/[\w$]/.test(line[i + 6] ?? '')
      ) {
        offsets.push(lineStart + i);
      }
    }
    lineStart += line.length + 1;
  }
  return offsets;
}

/**
 * Especificadores importados (estáticos, dinámicos y re-exports) con los patrones de
 * `architecture.test.ts`, pero solo donde la palabra clave está en código: las cadenas de
 * ejemplo de los tests de arquitectura (`"export { X } from '../infrastructure/x.ts';"`) no cuentan.
 */
export function codeImportSpecifiers(source: string): string[] {
  return keywordsInCode(source).flatMap((offset) => {
    for (const pattern of IMPORT_PATTERNS) {
      pattern.lastIndex = offset;
      const match = pattern.exec(source);
      if (match) return [match[1] ?? ''];
    }
    return [];
  });
}

/** Código de un archivo: entero en `.ts`, solo los bloques `<script>` en `.svelte`. */
const codeOf = (file: string, source: string): string =>
  file.endsWith('.svelte')
    ? [...source.matchAll(/<script\b[^>]*>([\s\S]*?)<\/script>/g)].map((m) => m[1] ?? '').join('\n')
    : source;

const isInside = (dir: string, target: string): boolean => {
  const rel = path.relative(dir, target);
  return rel !== '' && !rel.startsWith('..') && !path.isAbsolute(rel);
};

interface SourceFile {
  /** Ruta relativa a la raíz. */
  file: string;
  /** `src/` de la app hacia el que resuelve `@/` en este archivo, relativo a la raíz. */
  src: string;
  specifiers: string[];
}

function sourceFiles(root: string): SourceFile[] {
  return SCANNED.flatMap(({ dir, src, glob }) =>
    globSync(glob, { cwd: path.join(root, dir), exclude: (name) => name === 'node_modules' })
      .sort()
      .map((rel) => {
        const file = path.join(dir, rel);
        const specifiers = codeImportSpecifiers(codeOf(file, readFileSync(path.join(root, file), 'utf8')));
        return { file, src, specifiers };
      }),
  );
}

/** Destino de un especificador relativo o `@/`, relativo a la raíz; `null` si es un paquete o `node:`. */
const targetOf = ({ file, src }: SourceFile, specifier: string): string | null => {
  if (specifier.startsWith('@/')) return path.join(src, specifier.slice(2));
  if (specifier.startsWith('.')) return path.join(path.dirname(file), specifier);
  return null;
};

/** Cierre web de la API: archivos de apps/api/src que apps/web/tests importa directa o indirectamente. */
export function webClosure(files: SourceFile[]): string[] {
  const byPath = new Map(files.map((f) => [f.file, f]));
  const closure = new Set<string>();
  const pending = files
    .filter((f) => isInside(WEB_TESTS, f.file))
    .flatMap((f) => f.specifiers.filter((s) => s.startsWith('.')).map((s) => targetOf(f, s)));
  while (pending.length > 0) {
    const target = pending.pop();
    if (target === undefined || target === null || !isInside(API_SRC, target) || closure.has(target)) continue;
    closure.add(target);
    const source = byPath.get(target);
    if (source) pending.push(...source.specifiers.map((s) => targetOf(source, s)));
  }
  return [...closure].sort();
}

/** Infracciones de la regla de R8 en el árbol de `root`. */
export function importViolations(root: string): string[] {
  const files = sourceFiles(root);
  const closure = new Set(webClosure(files));
  return files.flatMap((source) =>
    source.specifiers.flatMap((specifier) => {
      const where = `${source.file} → '${specifier}'`;
      if (closure.has(source.file)) {
        return specifier.startsWith('@/')
          ? [
              `${where}: pertenece al cierre web de la API, que también comprueba el tsconfig de la web ` +
                '(allí @/ es apps/web/src); debe seguir relativa (excepción 2 de R8)',
            ]
          : [];
      }
      if (!specifier.startsWith('../')) return [];
      const target = targetOf(source, specifier) ?? '';
      if (isInside(source.src, target)) {
        return [`${where}: importación entre carpetas; usar '@/${path.relative(source.src, target)}'`];
      }
      const betweenApps = isInside(WEB_TESTS, source.file) && isInside(API_SRC, target);
      if (specifier.startsWith('../../') && !betweenApps) {
        return [`${where}: ninguna importación relativa fuera de las excepciones cruza ../../`];
      }
      return [];
    }),
  );
}

describe('R8 (#23): importaciones entre carpetas con @/, con sus dos excepciones', () => {
  test('el extractor lee importaciones reales de varias líneas y no cuenta las cadenas de ejemplo', () => {
    const source = [
      "import { describe } from 'node:test';",
      'import type {',
      '  A,',
      '  B,',
      "} from '../domain/ab.ts';",
      "export { C } from '@/x/c.ts';",
      "import './side-effect.ts';",
      "const lazy = await import('../lazy.ts');",
      'const sample = [',
      `  "import { Hono } from 'hono';",`,
      `  "export { X } from '../infrastructure/x.ts';",`,
      `  "const m = await import('../../health/infrastructure/y.ts');",`,
      "].join('\\n');",
      "// import { comentario } from '../comentario.ts';",
    ].join('\n');
    assert.deepEqual(codeImportSpecifiers(source).sort(), [
      '../domain/ab.ts',
      '../lazy.ts',
      './side-effect.ts',
      '@/x/c.ts',
      'node:test',
    ]);
  });

  test('la regla detecta cada caso en un árbol de prueba y respeta las dos excepciones', () => {
    const root = mkdtempSync(path.join(tmpdir(), 'tive-r8-imports-'));
    const write = (rel: string, content: string): void => {
      mkdirSync(path.dirname(path.join(root, rel)), { recursive: true });
      writeFileSync(path.join(root, rel), content);
    };
    try {
      write('apps/api/src/a/domain/x.ts', "import { y } from '../../b/domain/y.ts';\nimport { z } from './z.ts';\n");
      write('apps/api/src/a/domain/z.ts', "import { y } from '@/b/domain/y.ts';\n");
      write('apps/api/src/b/domain/y.ts', "import { c } from '../../../drizzle.config.ts';\n");
      write('apps/api/src/c/helpers.ts', "import { d } from '../d/ports.ts';\n");
      write('apps/api/src/d/ports.ts', "import { e } from '@/e/types.ts';\n");
      write(
        'apps/web/src/pages/P.svelte',
        '<script lang="ts">\n  import { api } from \'../lib/api.ts\';\n</script>\n<p>x</p>\n',
      );
      write('apps/web/src/lib/api.ts', 'export const api = 1;\n');
      write(
        'apps/web/tests/s.spec.ts',
        "import { h } from '../../api/src/c/helpers.ts';\nimport type { T } from '../src/lib/api.ts';\n",
      );
      assert.deepEqual(webClosure(sourceFiles(root)), [
        path.join('apps/api/src/c/helpers.ts'),
        path.join('apps/api/src/d/ports.ts'),
        path.join('apps/api/src/e/types.ts'),
      ]);
      const violations = importViolations(root).map((v) => v.slice(0, v.indexOf(':')));
      assert.deepEqual(violations.sort(), [
        `${path.join('apps/api/src/a/domain/x.ts')} → '../../b/domain/y.ts'`,
        `${path.join('apps/api/src/b/domain/y.ts')} → '../../../drizzle.config.ts'`,
        `${path.join('apps/api/src/d/ports.ts')} → '@/e/types.ts'`,
        `${path.join('apps/web/src/pages/P.svelte')} → '../lib/api.ts'`,
        `${path.join('apps/web/tests/s.spec.ts')} → '../src/lib/api.ts'`,
      ]);
    } finally {
      rmSync(root, { recursive: true, force: true });
    }
  });

  test('el cierre web de la API del repo se calcula siguiendo las importaciones de apps/web/tests', () => {
    const closure = webClosure(sourceFiles(repoRoot));
    for (const file of [
      'db/test-helpers.ts',
      'auth/infrastructure/scrypt-password-hasher.ts',
      'auth/domain/auth-ports.ts',
      'reconciliation/infrastructure/postgres-reconciliation-lock.ts',
    ]) {
      assert.ok(closure.includes(path.join(API_SRC, file)), `${file} no está en el cierre: ${closure.join(', ')}`);
    }
  });

  test('en el repo no queda ninguna infracción', () => {
    assert.deepEqual(importViolations(repoRoot), []);
  });
});
