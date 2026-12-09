import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import path from 'node:path';
import { aliasHookPath, allTestFiles, filesCoveredBy, repoRoot, workspacePackages } from './workspace.ts';

const probeIntegrationTest = path.join(
  repoRoot,
  'apps/api/src/health/infrastructure/postgres-database-health-probe.integration.test.ts',
);

const runProbeIntegrationTest = (env: NodeJS.ProcessEnv) => {
  // NODE_TEST_CONTEXT haría que el node --test hijo reporte al runner padre
  // en lugar de terminar con su propio exit code.
  const { DATABASE_URL: _url, NODE_TEST_CONTEXT: _ctx, ...baseEnv } = process.env;
  return spawnSync(process.execPath, ['--import', aliasHookPath, '--test', probeIntegrationTest], {
    cwd: repoRoot,
    encoding: 'utf8',
    env: { ...baseEnv, ...env },
  });
};

describe('R13: pnpm test:integration ejecuta los *.integration.test.ts contra Postgres', () => {
  test('el script test:integration de la raíz recorre los paquetes con pnpm -r', () => {
    const root = workspacePackages().find((p) => p.dir === '.');
    assert.match(root?.manifest.scripts?.['test:integration'] ?? '', /pnpm -r (run )?test:integration/);
  });

  test('los scripts test:integration usan node --test y cubren todos los *.integration.test.ts', () => {
    const packages = workspacePackages().filter((p) => p.manifest.scripts?.['test:integration']);
    for (const pkg of packages) {
      assert.match(pkg.manifest.scripts?.['test:integration'] ?? '', /node (--[\w-]+(=\S+)? )*--test/);
    }
    const covered = packages.flatMap((pkg) => filesCoveredBy(pkg, 'test:integration')).sort();
    const expected = allTestFiles().filter((f) => f.endsWith('.integration.test.ts'));
    assert.ok(expected.includes(path.normalize(path.relative(repoRoot, probeIntegrationTest))));
    assert.deepEqual(covered, expected);
  });

  test('con la base inalcanzable el test de integración termina con exit code ≠ 0', () => {
    const result = runProbeIntegrationTest({ DATABASE_URL: 'postgres://nobody:nothing@127.0.0.1:1/none' });
    assert.equal(typeof result.status, 'number');
    assert.notEqual(result.status, 0, result.stdout);
    assert.doesNotMatch(`${result.stdout}${result.stderr}`, /ERR_MODULE_NOT_FOUND/);
    assert.match(result.stdout, /(?:ℹ|#) skipped 0/);
  });

  test('sin DATABASE_URL el test de integración falla en lugar de saltarse', () => {
    const started = performance.now();
    const result = runProbeIntegrationTest({});
    const elapsedMs = performance.now() - started;
    assert.notEqual(result.status, 0, result.stdout);
    assert.doesNotMatch(`${result.stdout}${result.stderr}`, /ERR_MODULE_NOT_FOUND/);
    assert.match(result.stdout, /(?:ℹ|#) skipped 0/);
    // Sin handles vivos: el hijo debe terminar pronto en lugar de colgarse
    // (~60 s antes del fix, cuando la sonda abría un pool con URL vacía).
    assert.ok(elapsedMs < 30_000, `el hijo tardó ${Math.round(elapsedMs)} ms; posible handle vivo`);
  });
});
