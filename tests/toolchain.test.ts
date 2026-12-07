import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const rootPackageJson = JSON.parse(
  readFileSync(new URL('../package.json', import.meta.url), 'utf8'),
) as {
  packageManager?: string;
  devEngines?: {
    runtime?: { name?: string; version?: string; onFail?: string };
    packageManager?: { name?: string; version?: string; onFail?: string };
  };
};

describe('R2: toolchain fijada en el package.json raíz', () => {
  test('packageManager fija una versión exacta pnpm@12.x.y', () => {
    assert.match(rootPackageJson.packageManager ?? '', /^pnpm@12\.\d+\.\d+$/);
  });

  test('devEngines.runtime exige node ^26 con onFail error', () => {
    assert.deepEqual(rootPackageJson.devEngines?.runtime, {
      name: 'node',
      version: '^26',
      onFail: 'error',
    });
  });

  test('devEngines.packageManager exige pnpm ^12 con onFail error', () => {
    assert.deepEqual(rootPackageJson.devEngines?.packageManager, {
      name: 'pnpm',
      version: '^12',
      onFail: 'error',
    });
  });
});
