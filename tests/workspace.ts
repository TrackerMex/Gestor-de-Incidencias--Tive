// Utilidades compartidas por los tests de tooling del workspace.
import { readFileSync, globSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

export const repoRoot = fileURLToPath(new URL('..', import.meta.url));

/** Hook de resolución de `@/` para Node (#23); los hijos de Node lo reciben con `['--import', aliasHookPath]`. */
export const aliasHookPath = path.join(repoRoot, 'tooling', 'alias-hook.ts');

export interface PackageJson {
  name?: string;
  scripts?: Record<string, string>;
}

export interface WorkspacePackage {
  dir: string;
  manifest: PackageJson;
}

export function readJson<T>(relativePath: string): T {
  return JSON.parse(readFileSync(path.join(repoRoot, relativePath), 'utf8')) as T;
}

/** Patrones de `packages:` en pnpm-workspace.yaml (formato de lista simple). */
export function workspacePatterns(): string[] {
  const yaml = readFileSync(path.join(repoRoot, 'pnpm-workspace.yaml'), 'utf8');
  const patterns: string[] = [];
  let inPackages = false;
  for (const line of yaml.split('\n')) {
    if (/^packages:\s*$/.test(line)) {
      inPackages = true;
      continue;
    }
    if (inPackages) {
      const item = /^\s+-\s+['"]?([^'"\s]+)['"]?\s*$/.exec(line);
      if (item?.[1]) patterns.push(item[1]);
      else if (/^\S/.test(line)) inPackages = false;
    }
  }
  return patterns;
}

/** Paquetes del workspace, incluida la raíz (dir === '.'). */
export function workspacePackages(): WorkspacePackage[] {
  const dirs = workspacePatterns().flatMap((pattern) =>
    globSync(`${pattern}/package.json`, { cwd: repoRoot }).map((p) => path.dirname(p)),
  );
  return ['.', ...dirs].map((dir) => ({
    dir,
    manifest: readJson<PackageJson>(path.join(dir, 'package.json')),
  }));
}

/** Globs entre comillas simples que terminan en `.test.ts` dentro de un script. */
export function testGlobs(script: string): string[] {
  return [...script.matchAll(/'([^']+\.test\.ts)'/g)].map((m) => m[1] ?? '');
}

/** Todos los archivos de test del repo (sin node_modules), relativos a la raíz. */
export function allTestFiles(): string[] {
  return globSync('**/*.test.ts', {
    cwd: repoRoot,
    exclude: (name) => name === 'node_modules' || name === '.git',
  }).sort();
}

/** Archivos que cubre un script (`node --test '<glob>'`) de un paquete. */
export function filesCoveredBy(pkg: WorkspacePackage, scriptName: string): string[] {
  const script = pkg.manifest.scripts?.[scriptName] ?? '';
  const cwd = path.join(repoRoot, pkg.dir);
  return testGlobs(script).flatMap((glob) =>
    globSync(glob, { cwd, exclude: (name) => name === 'node_modules' }).map((f) =>
      path.normalize(path.join(pkg.dir, f)),
    ),
  );
}
