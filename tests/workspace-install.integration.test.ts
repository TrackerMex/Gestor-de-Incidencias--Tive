import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import path from 'node:path';
import { repoRoot, workspacePatterns } from './workspace.ts';

const lockfileHash = (): string =>
  createHash('sha256')
    .update(readFileSync(path.join(repoRoot, 'pnpm-lock.yaml')))
    .digest('hex');

describe('R1: pnpm install --frozen-lockfile instala el workspace', () => {
  test('pnpm-workspace.yaml declara los paquetes de apps/*', () => {
    assert.ok(workspacePatterns().includes('apps/*'));
  });

  test('el lockfile versionado incluye el importer apps/api', () => {
    const lockfile = readFileSync(path.join(repoRoot, 'pnpm-lock.yaml'), 'utf8');
    assert.match(lockfile, /^ {2}apps\/api:$/m);
  });

  test('termina con exit code 0 sin modificar pnpm-lock.yaml', () => {
    const before = lockfileHash();
    const result = spawnSync('pnpm', ['install', '--frozen-lockfile', '--offline'], {
      cwd: repoRoot,
      encoding: 'utf8',
    });
    assert.equal(result.status, 0, result.stderr || result.stdout);
    assert.equal(lockfileHash(), before);
  });
});
