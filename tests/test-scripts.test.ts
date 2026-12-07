import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import {
  allTestFiles,
  filesCoveredBy,
  repoRoot,
  workspacePackages,
} from './workspace.ts';

const isIntegration = (file: string): boolean => file.endsWith('.integration.test.ts');

describe('R10: pnpm test ejecuta node:test sobre los tests unitarios del workspace', () => {
  test('el workspace declara al menos apps/api', () => {
    const dirs = workspacePackages().map((p) => p.dir);
    assert.ok(dirs.includes(path.normalize('apps/api')), `paquetes: ${dirs.join(', ')}`);
  });

  test('cada paquete tiene un script test basado en node --test', () => {
    for (const pkg of workspacePackages()) {
      assert.match(pkg.manifest.scripts?.test ?? '', /node --test/, `paquete ${pkg.dir}`);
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
