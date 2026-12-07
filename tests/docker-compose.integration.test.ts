import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { repoRoot } from './workspace.ts';

const dockerCompose = (...args: string[]) =>
  spawnSync('docker', ['compose', ...args], { cwd: repoRoot, encoding: 'utf8' });

describe('R3: docker compose up deja Postgres healthy en 60 s o menos', () => {
  test('up -d --wait termina en ≤ 60 s y el servicio postgres queda healthy', () => {
    const started = performance.now();
    const up = dockerCompose('up', '-d', '--wait', '--wait-timeout', '60');
    const elapsedMs = performance.now() - started;
    assert.equal(up.status, 0, up.stderr || up.stdout);
    assert.ok(elapsedMs <= 60_000, `tardó ${Math.round(elapsedMs)} ms`);

    const ps = dockerCompose('ps', '--format', '{{.Service}} {{.Health}}');
    assert.equal(ps.status, 0, ps.stderr);
    assert.deepEqual(ps.stdout.trim().split('\n'), ['postgres healthy']);
  });
});
