import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { repoRoot } from './workspace.ts';

/** Carga init.config.sh en bash y devuelve el valor de las variables pedidas. */
function initConfig(): Record<string, string> {
  const script = [
    'source ./init.config.sh',
    'printf "INSTALL_CMD=%s\\n" "$INSTALL_CMD"',
    'printf "TEST_CMD=%s\\n" "$TEST_CMD"',
    'printf "TYPECHECK_CMD=%s\\n" "$TYPECHECK_CMD"',
    'printf "LINT_CMD=%s\\n" "$LINT_CMD"',
    'printf "REQUIRED_ENV_VARS=%s\\n" "${REQUIRED_ENV_VARS[*]}"',
  ].join('\n');
  const result = spawnSync('bash', ['-c', script], { cwd: repoRoot, encoding: 'utf8' });
  assert.equal(result.status, 0, result.stderr);
  return Object.fromEntries(
    result.stdout
      .trim()
      .split('\n')
      .map((line) => [line.slice(0, line.indexOf('=')), line.slice(line.indexOf('=') + 1)]),
  );
}

describe('R12: init.config.sh define install, test y typecheck reales', () => {
  test('INSTALL_CMD instala con el lockfile congelado (R1)', () => {
    assert.equal(initConfig().INSTALL_CMD, 'pnpm install --frozen-lockfile');
  });

  test('TEST_CMD levanta Postgres y ejecuta tests unitarios e integración (R10 + R13)', () => {
    const cmd = initConfig().TEST_CMD ?? '';
    const up = cmd.indexOf('docker compose up -d --wait');
    const unit = cmd.search(/pnpm test(?!:)/);
    const integration = cmd.indexOf('pnpm test:integration');
    assert.ok(up >= 0, 'levanta Postgres con docker compose up -d --wait');
    assert.ok(unit > up, 'ejecuta pnpm test después de levantar Postgres');
    assert.ok(integration > up, 'ejecuta pnpm test:integration después de levantar Postgres');
    assert.doesNotMatch(cmd, /;|\|\|/, 'encadena con && para que un fallo corte la ejecución');
  });

  test('TYPECHECK_CMD ejecuta pnpm typecheck (R11)', () => {
    assert.equal(initConfig().TYPECHECK_CMD, 'pnpm typecheck');
  });

  test('REQUIRED_ENV_VARS incluye DATABASE_URL', () => {
    assert.ok((initConfig().REQUIRED_ENV_VARS ?? '').split(' ').includes('DATABASE_URL'));
  });
});

describe('R14 (#23): ./init.sh falla en su paso de lint si hay archivos sin formatear', () => {
  test('LINT_CMD ejecuta pnpm fmt:check', () => {
    assert.equal(initConfig().LINT_CMD, 'pnpm fmt:check');
  });
});
