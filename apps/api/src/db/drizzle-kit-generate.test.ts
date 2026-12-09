import { describe, test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { cpSync, globSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const apiDir = fileURLToPath(new URL('../../', import.meta.url));
const drizzleKit = path.join(apiDir, 'node_modules', '.bin', 'drizzle-kit');

const listFiles = (dir: string): string[] => globSync('**/*', { cwd: dir }).sort();

describe('R4 (#23): drizzle-kit generate carga el esquema y no ve cambios de esquema', () => {
  let dir = '';
  let out = '';

  before(() => {
    dir = mkdtempSync(path.join(tmpdir(), 'tive-r4-drizzle-'));
    out = path.join(dir, 'drizzle');
    cpSync(path.join(apiDir, 'drizzle'), out, { recursive: true });
  });

  after(() => rmSync(dir, { recursive: true, force: true }));

  /**
   * Ejecuta `drizzle-kit generate` desde apps/api con una copia de drizzle.config.ts cuyo `out` es la
   * copia temporal de drizzle/. drizzle-kit antepone `./` a `out`, así que va relativo al cwd.
   */
  const generate = (schema?: string) => {
    let config = readFileSync(path.join(apiDir, 'drizzle.config.ts'), 'utf8').replace(
      /out:\s*'[^']*'/,
      `out: '${path.relative(apiDir, out)}'`,
    );
    if (schema !== undefined) config = config.replace(/schema:\s*'[^']*'/, `schema: '${schema}'`);
    const configPath = path.join(dir, 'drizzle.config.ts');
    writeFileSync(configPath, config);
    const result = spawnSync(drizzleKit, ['generate', '--config', configPath], { cwd: apiDir, encoding: 'utf8' });
    return { status: result.status, output: `${result.stdout}${result.stderr}` };
  };

  test('con la configuración del repo informa «No schema changes» y no genera ninguna migración', () => {
    const before = listFiles(out);
    const result = generate();
    assert.equal(result.status, 0, result.output);
    assert.match(result.output, /No schema changes/);
    assert.deepEqual(listFiles(out), before);
    assert.deepEqual(before, listFiles(path.join(apiDir, 'drizzle')));
  });

  test('un esquema que importa @/ se carga con los paths de apps/api/tsconfig.json', () => {
    const aliasSchema = path.join(dir, 'alias-schema.ts');
    writeFileSync(aliasSchema, "export * from '@/db/schema.ts';\n");
    const before = listFiles(out);
    const result = generate(aliasSchema);
    assert.equal(result.status, 0, result.output);
    assert.match(result.output, /No schema changes/);
    assert.doesNotMatch(result.output, /MODULE_NOT_FOUND/);
    assert.deepEqual(listFiles(out), before);
  });
});
