import { describe, test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { globSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { aliasHookPath, repoRoot } from './workspace.ts';
import { aliasHookArgs } from '../apps/api/src/test-support/alias-hook-args.ts';

/** Crea los archivos indicados (ruta relativa → contenido) bajo `dir`. */
const writeTree = (dir: string, files: Record<string, string>): void => {
  for (const [rel, content] of Object.entries(files)) {
    mkdirSync(path.dirname(path.join(dir, rel)), { recursive: true });
    writeFileSync(path.join(dir, rel), content);
  }
};

/**
 * Lanza Node sobre `entry`. Este archivo es la excepción del test estático de R7:
 * prueba el propio hook, también sin él, así que recibe los argumentos completos.
 */
const runNode = (args: string[], cwd: string) =>
  spawnSync(process.execPath, args, { cwd, encoding: 'utf8', env: { PATH: process.env.PATH ?? '' } });

const withHook = (entry: string): string[] => ['--import', aliasHookPath, entry];

describe('R5 (#23): el hook resuelve @/ hacia el src/ de la app que importa', () => {
  let dir = '';

  before(() => {
    dir = mkdtempSync(path.join(tmpdir(), 'tive-r5-alias-'));
    writeTree(dir, {
      // Raíz sin src/: los módulos de outside/ no pertenecen a ninguna app.
      'package.json': '{ "type": "module" }\n',
      'outside/uses-alias.ts': "import '@/lib/name.ts';\n",
      'node_modules/@scope/pkg/package.json': '{ "name": "@scope/pkg", "type": "module", "exports": "./index.js" }\n',
      'node_modules/@scope/pkg/index.js': "export const scoped = 'scoped';\n",
      'node_modules/plain/package.json': '{ "name": "plain", "type": "module", "exports": "./index.js" }\n',
      'node_modules/plain/index.js': "export const plain = 'plain';\n",
      'app-a/package.json': '{ "name": "app-a", "type": "module" }\n',
      'app-a/src/lib/name.ts': "export const name: string = 'A';\n",
      'app-a/src/lib/dynamic.ts': "export const dynamic = 'dyn-A';\n",
      'app-a/src/lib/reexported.ts': "export const reexported = 're-A';\n",
      'app-a/src/lib/barrel.ts': "export { reexported } from '@/lib/reexported.ts';\n",
      'app-a/src/lib/local.ts': "export const local = 'local';\n",
      'app-a/src/main.ts': [
        "import { name } from '@/lib/name.ts';",
        "import { reexported } from '@/lib/barrel.ts';",
        "import { local } from './lib/local.ts';",
        "import { join } from 'node:path';",
        "import { scoped } from '@scope/pkg';",
        "import { plain } from 'plain';",
        "import { otherName } from '../../app-b/src/entry.ts';",
        "const { dynamic } = await import('@/lib/dynamic.ts');",
        'console.log(JSON.stringify({ name, dynamic, reexported, local, join: join("a", "b"), scoped, plain, otherName }));',
        '',
      ].join('\n'),
      'app-a/src/missing.ts': "import '@/lib/does-not-exist.ts';\n",
      'app-b/package.json': '{ "name": "app-b", "type": "module" }\n',
      'app-b/src/lib/name.ts': "export const name: string = 'B';\n",
      'app-b/src/entry.ts': "export { name as otherName } from '@/lib/name.ts';\n",
    });
  });

  after(() => rmSync(dir, { recursive: true, force: true }));

  test('estático, dinámico y re-export, cada app con su propio src/ y el resto de especificadores sin cambios', () => {
    const result = runNode(withHook(path.join(dir, 'app-a/src/main.ts')), dir);
    assert.equal(result.status, 0, result.stderr);
    assert.deepEqual(JSON.parse(result.stdout), {
      name: 'A',
      dynamic: 'dyn-A',
      reexported: 're-A',
      local: 'local',
      join: path.join('a', 'b'),
      scoped: 'scoped',
      plain: 'plain',
      otherName: 'B',
    });
    assert.doesNotMatch(result.stderr, /ExperimentalWarning/);
  });

  test('un destino inexistente falla con ERR_MODULE_NOT_FOUND y nombra la ruta resuelta en src/', () => {
    const result = runNode(withHook(path.join(dir, 'app-a/src/missing.ts')), dir);
    assert.notEqual(result.status, 0);
    assert.match(result.stderr, /ERR_MODULE_NOT_FOUND/);
    assert.ok(
      result.stderr.includes(path.join(dir, 'app-a', 'src', 'lib', 'does-not-exist.ts')),
      result.stderr,
    );
  });

  test('un módulo que no pertenece a una app con src/ falla con ERR_MODULE_NOT_FOUND', () => {
    const result = runNode(withHook(path.join(dir, 'outside/uses-alias.ts')), dir);
    assert.notEqual(result.status, 0);
    assert.match(result.stderr, /ERR_MODULE_NOT_FOUND/);
    assert.ok(result.stderr.includes(`imported from ${path.join(dir, 'outside', 'uses-alias.ts')}`), result.stderr);
  });

  test('sin el hook, Node no resuelve @/ y falla con ERR_MODULE_NOT_FOUND', () => {
    const result = runNode([path.join(dir, 'app-a/src/main.ts')], dir);
    assert.notEqual(result.status, 0);
    assert.match(result.stderr, /ERR_MODULE_NOT_FOUND/);
    assert.ok(result.stderr.includes(`imported from ${path.join(dir, 'app-a', 'src', 'main.ts')}`), result.stderr);
  });
});

/** Archivos que lanzan Node a propósito sin `aliasHookArgs`: este, que prueba el propio hook (también sin él). */
const SPAWN_EXEMPT = new Set([path.join('tests', 'alias-hook.test.ts')]);

/** Llamadas `spawn`/`spawnSync(process.execPath, …)` de `apps/` y `tests/` cuyo segundo argumento no empieza por el hook. */
const spawnSites = (): { file: string; usesHook: boolean }[] =>
  globSync(['apps/**/*.ts', 'tests/**/*.ts'], {
    cwd: repoRoot,
    exclude: (name) => name === 'node_modules' || name === 'dist',
  })
    .filter((file) => !SPAWN_EXEMPT.has(file))
    .flatMap((file) => {
      const source = readFileSync(path.join(repoRoot, file), 'utf8');
      return [...source.matchAll(/\bspawn(?:Sync)?\(\s*process\.execPath\s*,\s*/g)].map((m) => ({
        file,
        usesHook: /^\[\s*(?:\.\.\.aliasHookArgs\b|'--import'\s*,\s*aliasHookPath\b)/.test(
          source.slice((m.index ?? 0) + m[0].length),
        ),
      }));
    });

describe('R7 (#23): los procesos hijos reciben el hook de forma explícita', () => {
  let dir = '';

  before(() => {
    dir = mkdtempSync(path.join(tmpdir(), 'tive-r7-alias-'));
    writeTree(dir, {
      'app/package.json': '{ "type": "module" }\n',
      'app/src/lib/value.ts': "export const value: number = 7;\n",
      'app/src/main.ts': "import { value } from '@/lib/value.ts';\nif (value !== 7) process.exit(3);\n",
    });
  });

  after(() => rmSync(dir, { recursive: true, force: true }));

  test('aliasHookArgs (API y e2e) y aliasHookPath (raíz) apuntan al mismo hook', () => {
    assert.deepEqual(aliasHookArgs, ['--import', aliasHookPath]);
    assert.equal(aliasHookPath, path.join(repoRoot, 'tooling', 'alias-hook.ts'));
  });

  test('un hijo lanzado con aliasHookArgs sobre un módulo que importa @/ termina con 0', () => {
    const result = spawnSync(process.execPath, [...aliasHookArgs, path.join(dir, 'app/src/main.ts')], {
      encoding: 'utf8',
      env: { PATH: process.env.PATH ?? '' },
    });
    assert.equal(result.status, 0, result.stderr);
  });

  test('toda llamada a spawn/spawnSync con process.execPath en apps/ y tests/ pasa el hook', () => {
    const sites = spawnSites();
    for (const area of ['apps/api/', 'apps/web/', 'tests/']) {
      assert.ok(
        sites.some((s) => s.file.startsWith(path.normalize(area))),
        `ninguna llamada encontrada en ${area}`,
      );
    }
    assert.deepEqual(
      sites.filter((s) => !s.usesHook).map((s) => s.file),
      [],
      'cada hijo de Node debe recibir [...aliasHookArgs, …] o [\'--import\', aliasHookPath, …]',
    );
  });
});
