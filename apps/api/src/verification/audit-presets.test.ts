import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, readFile, rm, stat } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { AuditReader, Row } from '@/tive-api/domain/audit-contract.ts';
import { runAudit } from './audit-presets.ts';

test('R10 reports per account expose only anonymous evidence, even after an error', async (t) => {
  const home = await mkdtemp(join(tmpdir(), 'audit-test-'));
  t.after(() => rm(home, { recursive: true, force: true }));
  const secret = 'nombre@privado.test';
  const reader: AuditReader = {
    async read(path) {
      if (path.includes('alerts')) throw Error(secret);
      const routes: Record<string, Row[]> = {
        '/Accounts': [12345678, 87654321].map((accountId) => ({ accountId, name: secret })),
        '/Devices': [{ deviceId: 'sensitive-id', alertPresetIds: [3456789], location: secret }],
        '/AlertPresets': [{ id: 3456789, name: secret, assignees: [secret] }],
        '/AlertPresets/3456789': [{ id: 3456789, description: secret }],
      };
      return { rows: routes[path] ?? [], requests: 1, errors: [] };
    },
  };
  const messages: string[] = [];
  const dir = await runAudit(reader, ['--account', '12345678', '--account', '87654321'], home, (s) => messages.push(s));
  assert.ok(dir);
  for (const alias of ['A1', 'A2']) {
    const folder = join(dir, alias);
    const json = await readFile(join(folder, 'snapshot_presets.json'), 'utf8');
    const markdown = await readFile(join(folder, 'informe.md'), 'utf8');
    assert.equal(JSON.parse(json).questions.length, 13);
    assert.match(markdown, /D1.alerts:unavailable/);
    assert.match(markdown, /Batería/);
    assert.doesNotMatch(json + markdown + messages.join(''), /12345678|87654321|3456789|privado|sensitive-id/);
    assert.equal((await stat(folder)).mode & 0o077, 0);
  }
});
test('R1 R2 invalid flags never initiate requests', async () => {
  const reader: AuditReader = {
    async read() {
      assert.fail('unexpected read');
    },
  };
  await assert.rejects(
    runAudit(reader, ['--list', '--account', '1'], '', () => {}),
    /selección/,
  );
});
