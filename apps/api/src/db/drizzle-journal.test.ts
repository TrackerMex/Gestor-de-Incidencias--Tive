import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, globSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const drizzleDir = path.join(
  fileURLToPath(new URL('.', import.meta.url)),
  '..',
  '..',
  'drizzle',
);

interface Journal {
  entries: { tag: string }[];
}

describe('R2: diario de migraciones íntegro con su SQL', () => {
  test('cada entrada del diario tiene su archivo SQL', () => {
    const journal = JSON.parse(
      readFileSync(path.join(drizzleDir, 'meta', '_journal.json'), 'utf8'),
    ) as Journal;
    assert.ok(journal.entries.length > 0, 'el diario tiene al menos una migración');
    for (const entry of journal.entries) {
      assert.ok(
        existsSync(path.join(drizzleDir, `${entry.tag}.sql`)),
        `falta el SQL de la migración ${entry.tag}`,
      );
    }
  });

  test('cada archivo SQL está referenciado por el diario', () => {
    const journal = JSON.parse(
      readFileSync(path.join(drizzleDir, 'meta', '_journal.json'), 'utf8'),
    ) as Journal;
    const referenced = journal.entries.map((entry) => `${entry.tag}.sql`).sort();
    const files = globSync('*.sql', { cwd: drizzleDir }).sort();
    assert.deepEqual(files, referenced);
  });
});
