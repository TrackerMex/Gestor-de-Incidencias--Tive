import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import path from 'node:path';
import { repoRoot } from './workspace.ts';

const read = (relative: string): string => readFileSync(path.join(repoRoot, relative), 'utf8');

/** Archivos `*.test.ts` bajo `dir`, sin `node_modules`. */
function testFiles(dir: string): string[] {
  const found: string[] = [];
  for (const entry of readdirSync(dir)) {
    if (entry === 'node_modules') continue;
    const full = path.join(dir, entry);
    if (statSync(full).isDirectory()) found.push(...testFiles(full));
    else if (entry.endsWith('.test.ts')) found.push(full);
  }
  return found;
}

describe('R21 (#24): cada muestra REST real se usa en al menos un test con R-id', () => {
  test('cada archivo de docs/payloads/rest/ aparece en un test de la API cuyo título lleva R<n> (#24)', () => {
    const samples = readdirSync(path.join(repoRoot, 'docs/payloads/rest')).filter((name) => name.endsWith('.json'));
    assert.ok(samples.length > 0);
    const tests = testFiles(path.join(repoRoot, 'apps/api/src')).map((file) => readFileSync(file, 'utf8'));
    const missing = samples.filter(
      (sample) => !tests.some((source) => source.includes(`'${sample}'`) && /R\d+ \(#24\)/.test(source)),
    );
    assert.deepEqual(missing, []);
  });
});

describe('R22 (#24): documentación del mapeo de ubicación', () => {
  test('cada comando node de los bloques sh de docs/payloads/README.md lleva el hook de alias', () => {
    const readme = read('docs/payloads/README.md');
    const blocks = [...readme.matchAll(/```sh\n([\s\S]*?)```/g)].map((match) => match[1] ?? '');
    const commands = blocks
      .flatMap((block) => block.split('\n'))
      .map((line) => line.trim())
      .filter((line) => /^node\s/.test(line));
    assert.ok(commands.length >= 2, 'el README tiene los comandos de reproducción');
    for (const command of commands) assert.match(command, /--import=\.\/tooling\/alias-hook\.ts/, command);
  });

  test('probar-en-local documenta el relleno con --dry-run, --max-requests y TIVE_READ_ONLY=true', () => {
    const doc = read('docs/probar-en-local.md');
    assert.match(doc, /readings:backfill-locations/);
    assert.match(doc, /--dry-run/);
    assert.match(doc, /--max-requests/);
    assert.match(doc, /TIVE_READ_ONLY=true/);
  });

  test('docs/tive/api.md documenta la forma confirmada de la ubicación y publicShipmentId con sus muestras', () => {
    const doc = read('docs/tive/api.md');
    assert.match(doc, /publicShipmentId/);
    for (const sample of ['shipment-tracker-data.json', 'shipment-status.json', 'shipment-alerts.json']) {
      assert.match(doc, new RegExp(`payloads/rest/${sample.replace('.', '\\.')}`), sample);
    }
    assert.match(doc, /lastLocation/);
    assert.match(doc, /currentLocation/);
  });
});
