import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { aliasHookPath, allTestFiles, filesCoveredBy, repoRoot, testGlobs, workspacePackages } from './workspace.ts';

const isIntegration = (file: string): boolean => file.endsWith('.integration.test.ts');

describe('R10: pnpm test ejecuta node:test sobre los tests unitarios del workspace', () => {
  test('el workspace declara al menos apps/api', () => {
    const dirs = workspacePackages().map((p) => p.dir);
    assert.ok(dirs.includes(path.normalize('apps/api')), `paquetes: ${dirs.join(', ')}`);
  });

  test('cada paquete tiene un script test basado en node --test', () => {
    for (const pkg of workspacePackages()) {
      assert.match(pkg.manifest.scripts?.test ?? '', /node (--[\w-]+(=\S+)? )*--test/, `paquete ${pkg.dir}`);
    }
  });

  test('el script test de la raíz recorre los paquetes con pnpm -r', () => {
    const root = workspacePackages().find((p) => p.dir === '.');
    assert.match(root?.manifest.scripts?.test ?? '', /pnpm -r (run )?test/);
  });

  test('los scripts test cubren todos los *.test.ts unitarios y ningún *.integration.test.ts', () => {
    const covered = workspacePackages()
      .flatMap((pkg) => filesCoveredBy(pkg, 'test'))
      .sort();
    const expected = allTestFiles().filter((f) => !isIntegration(f));
    assert.deepEqual(covered, expected);
    assert.equal(covered.some(isIntegration), false);
  });
});

describe('R11: pnpm typecheck ejecuta tsc --noEmit estricto en todo el workspace', () => {
  const tsc = path.join(repoRoot, 'node_modules', '.bin', 'tsc');

  test('cada paquete tiene un script typecheck con tsc --noEmit', () => {
    for (const pkg of workspacePackages()) {
      assert.match(pkg.manifest.scripts?.typecheck ?? '', /tsc --noEmit/, `paquete ${pkg.dir}`);
    }
  });

  test('el script typecheck de la raíz recorre los paquetes con pnpm -r', () => {
    const root = workspacePackages().find((p) => p.dir === '.');
    assert.match(root?.manifest.scripts?.typecheck ?? '', /pnpm -r (run )?typecheck/);
  });

  test('el tsconfig efectivo de cada paquete está en modo strict', () => {
    for (const pkg of workspacePackages()) {
      const result = spawnSync(tsc, ['--showConfig', '-p', path.join(repoRoot, pkg.dir)], {
        encoding: 'utf8',
      });
      assert.equal(result.status, 0, result.stderr || result.stdout);
      const config = JSON.parse(result.stdout) as { compilerOptions?: { strict?: boolean } };
      assert.equal(config.compilerOptions?.strict, true, `paquete ${pkg.dir}`);
    }
  });

  test('un error de tipos hace que tsc --noEmit termine con exit code distinto de 0', () => {
    const dir = mkdtempSync(path.join(tmpdir(), 'tive-r11-'));
    try {
      writeFileSync(
        path.join(dir, 'tsconfig.json'),
        JSON.stringify({
          extends: path.join(repoRoot, 'tsconfig.base.json'),
          compilerOptions: { typeRoots: [path.join(repoRoot, 'node_modules', '@types')] },
          include: ['*.ts'],
        }),
      );
      writeFileSync(path.join(dir, 'broken.ts'), 'export const n: number = "no es un número";\n');
      const result = spawnSync(tsc, ['--noEmit', '-p', dir], { encoding: 'utf8' });
      assert.equal(result.error, undefined, 'tsc debe estar instalado en el workspace');
      assert.equal(typeof result.status, 'number');
      assert.notEqual(result.status, 0, 'tsc debería fallar con un error de tipos');
      assert.match(result.stdout, /broken\.ts/);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });
});

describe('R1 (#23): TypeScript resuelve @/ hacia el src/ de cada app, con extensión obligatoria', () => {
  const tsc = path.join(repoRoot, 'node_modules', '.bin', 'tsc');

  test('el tsconfig efectivo de apps/api y apps/web declara paths @/* → ./src/* sin baseUrl', () => {
    for (const app of ['apps/api', 'apps/web']) {
      const result = spawnSync(tsc, ['--showConfig', '-p', path.join(repoRoot, app)], { encoding: 'utf8' });
      assert.equal(result.status, 0, result.stderr || result.stdout);
      const { compilerOptions } = JSON.parse(result.stdout) as {
        compilerOptions?: { paths?: Record<string, string[]>; baseUrl?: string };
      };
      assert.deepEqual(compilerOptions?.paths, { '@/*': ['./src/*'] }, app);
      assert.equal(compilerOptions?.baseUrl, undefined, `${app} no usa baseUrl`);
    }
  });

  test('una importación @/ sin extensión hace fallar tsc --noEmit; con la extensión real pasa', () => {
    const dir = mkdtempSync(path.join(tmpdir(), 'tive-r1-alias-'));
    try {
      writeFileSync(
        path.join(dir, 'tsconfig.json'),
        JSON.stringify({
          extends: path.join(repoRoot, 'tsconfig.base.json'),
          compilerOptions: {
            typeRoots: [path.join(repoRoot, 'node_modules', '@types')],
            paths: { '@/*': ['./src/*'] },
          },
          include: ['src/**/*.ts'],
        }),
      );
      writeFileSync(path.join(dir, 'package.json'), '{ "type": "module" }\n');
      mkdirSync(path.join(dir, 'src', 'lib'), { recursive: true });
      writeFileSync(path.join(dir, 'src', 'lib', 'value.ts'), 'export const value = 1;\n');
      writeFileSync(
        path.join(dir, 'src', 'main.ts'),
        "import { value } from '@/lib/value.ts';\nexport const n: number = value;\n",
      );
      const ok = spawnSync(tsc, ['--noEmit', '-p', dir], { encoding: 'utf8' });
      assert.equal(ok.status, 0, ok.stdout);

      writeFileSync(
        path.join(dir, 'src', 'main.ts'),
        "import { value } from '@/lib/value';\nexport const n: number = value;\n",
      );
      const broken = spawnSync(tsc, ['--noEmit', '-p', dir], { encoding: 'utf8' });
      assert.notEqual(broken.status, 0, 'tsc debería fallar con @/ sin extensión');
      assert.match(broken.stdout, /main\.ts/);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });
});

describe('R6 (#23): los scripts que lanzan Node sobre código de una app precargan el hook de alias', () => {
  /** Invocaciones de `node` de un script (`a && b`), con sus opciones iniciales. */
  const nodeInvocations = (script: string): { command: string; options: string[] }[] =>
    script
      .split('&&')
      .map((part) => part.trim())
      .filter((part) => /^node\s/.test(part))
      .map((command) => ({
        command,
        options: (/^node ((?:--[\w-]+(?:=\S+)? )*)/.exec(command)?.[1] ?? '').trim().split(/\s+/),
      }));

  test('cada node de los scripts de apps/* lleva --import= con la ruta del hook antes del script o de --test', () => {
    const invoked: string[] = [];
    const missing: string[] = [];
    for (const pkg of workspacePackages().filter((p) => p.dir !== '.')) {
      for (const [name, script] of Object.entries(pkg.manifest.scripts ?? {})) {
        for (const { command, options } of nodeInvocations(script)) {
          invoked.push(`${pkg.manifest.name} ${name}`);
          const hook = options.find((option) => option.startsWith('--import='));
          const target = hook === undefined ? '' : path.resolve(repoRoot, pkg.dir, hook.slice('--import='.length));
          if (target !== aliasHookPath) missing.push(`${pkg.dir} ${name}: ${command}`);
        }
      }
    }
    for (const expected of [
      '@tive/api start',
      '@tive/api webhook:demo',
      '@tive/api test',
      '@tive/api test:integration',
      '@tive/api db:migrate',
      '@tive/api auth:seed-admin',
      '@tive/web test',
      '@tive/web test:integration',
    ]) {
      assert.ok(invoked.includes(expected), `${expected} debería lanzar node; encontrados: ${invoked.join(', ')}`);
    }
    assert.deepEqual(missing, []);
  });

  test('los node --test de la raíz solo ejecutan tests/, que no es una app, y no precargan el hook', () => {
    const root = workspacePackages().find((p) => p.dir === '.');
    const invocations = Object.values(root?.manifest.scripts ?? {}).flatMap(nodeInvocations);
    assert.ok(invocations.length > 0);
    for (const { command, options } of invocations) {
      assert.ok(
        testGlobs(command).every((glob) => glob.startsWith('tests/')),
        command,
      );
      assert.equal(
        options.some((option) => option.startsWith('--import')),
        false,
        command,
      );
    }
  });

  test('ningún script inyecta el hook por NODE_OPTIONS', () => {
    for (const pkg of workspacePackages()) {
      for (const [name, script] of Object.entries(pkg.manifest.scripts ?? {})) {
        assert.doesNotMatch(script, /NODE_OPTIONS/, `${pkg.dir} ${name}`);
      }
    }
  });
});
