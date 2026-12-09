import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { copyFileSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { readJson, repoRoot, type PackageJson } from './workspace.ts';

interface OxfmtConfig {
  [option: string]: unknown;
  ignorePatterns?: string[];
}

interface RootManifest extends PackageJson {
  devDependencies?: Record<string, string>;
}

const binDir = path.join(repoRoot, 'node_modules', '.bin');
const oxfmt = path.join(binDir, 'oxfmt');

/** Muestras que Oxfmt reformatea, por extensión. */
const UNFORMATTED: Record<string, string> = {
  '.ts': 'const   a = {b:1}\n',
  '.js': 'const   a = {b:1}\n',
  '.svelte': '<script>\nlet a=1\n</script>\n<p>{a}</p>\n',
  '.css': 'a{color:red}\n',
  '.json': '{"a":1}\n',
  '.yaml': 'a:   1\n',
  '.yml': 'a:   1\n',
  '.html': '<!doctype html>\n<html><body><p   class="a">x</p></body></html>\n',
  '.md': '#   Título\n',
};

/** Directorio temporal con la configuración y el `.gitignore` del repo, más los archivos indicados. */
function scratchRepo(files: string[]): string {
  const dir = mkdtempSync(path.join(tmpdir(), 'tive-oxfmt-'));
  copyFileSync(path.join(repoRoot, '.oxfmtrc.json'), path.join(dir, '.oxfmtrc.json'));
  copyFileSync(path.join(repoRoot, '.gitignore'), path.join(dir, '.gitignore'));
  for (const file of files) {
    mkdirSync(path.dirname(path.join(dir, file)), { recursive: true });
    writeFileSync(path.join(dir, file), UNFORMATTED[path.extname(file)] ?? UNFORMATTED['.json'] ?? '');
  }
  return dir;
}

describe('R11 (#23): .oxfmtrc.json conserva el estilo actual y oxfmt está fijado', () => {
  const config = readJson<OxfmtConfig>('.oxfmtrc.json');

  test('120 columnas, comillas simples, punto y coma, comas finales, Svelte con espacios estrictos', () => {
    assert.equal(config.printWidth, 120);
    assert.equal(config.singleQuote, true);
    assert.equal(config.semi, true);
    assert.equal(config.trailingComma, 'all');
    assert.equal(config.sortPackageJson, false);
    assert.equal(config.svelte, true);
    assert.equal(config.htmlWhitespaceSensitivity, 'strict');
  });

  test('el resto de opciones queda por defecto: sin ordenar importaciones ni clases de Tailwind', () => {
    assert.deepEqual(Object.keys(config).sort(), [
      '$schema',
      'htmlWhitespaceSensitivity',
      'ignorePatterns',
      'printWidth',
      'semi',
      'singleQuote',
      'sortPackageJson',
      'svelte',
      'trailingComma',
    ]);
    assert.equal(config.sortImports, undefined);
    assert.equal(config.sortTailwindcss, undefined);
  });

  test('ignorePatterns excluye el Markdown, el arnés, secret/, graphify-out/ y las migraciones generadas', () => {
    assert.deepEqual(config.ignorePatterns, [
      '**/*.md',
      '.claude/',
      'docs/',
      'specs/',
      'progress/',
      'secret/',
      'graphify-out/',
      'feature_list.json',
      'skills-lock.json',
      'apps/api/drizzle/',
    ]);
  });

  test('oxfmt es devDependency de la raíz con versión exacta, sin ^ ni ~', () => {
    const version = readJson<RootManifest>('package.json').devDependencies?.oxfmt ?? '';
    assert.match(version, /^\d+\.\d+\.\d+$/);
  });
});

describe('R12 (#23): pnpm fmt solo procesa el alcance del formateo', () => {
  const included = [
    'apps/api/src/module/file.ts',
    'apps/api/package.json',
    'apps/api/tsconfig.json',
    'apps/web/src/components/Widget.svelte',
    'apps/web/src/app.css',
    'apps/web/src/lib/value.ts',
    'apps/web/svelte.config.js',
    'apps/web/index.html',
    'apps/web/tests/page.spec.ts',
    'apps/web/tests/fixtures/data.yml',
    'tests/tooling.test.ts',
    'tooling/hook.ts',
    'package.json',
    'tsconfig.json',
    'tsconfig.base.json',
    'pnpm-workspace.yaml',
    'docker-compose.yml',
  ];
  const excluded = [
    'README.md',
    'apps/web/src/notes.md',
    'apps/api/drizzle/meta/_journal.json',
    'docs/payloads/sample.json',
    'docs/design/page.html',
    'specs/feature/data.json',
    'progress/data.json',
    '.claude/settings.json',
    'secret/credentials.json',
    'graphify-out/graph.json',
    'feature_list.json',
    'skills-lock.json',
    'node_modules/pkg/index.js',
    'apps/web/node_modules/pkg/index.js',
    'apps/web/dist/assets/index.js',
    'apps/web/test-results/report.json',
    'data/spool.json',
  ];

  test('--list-different lista exactamente los archivos del alcance', () => {
    const dir = scratchRepo([...included, ...excluded]);
    try {
      const result = spawnSync(oxfmt, ['--list-different'], { cwd: dir, encoding: 'utf8' });
      assert.notEqual(result.status, 0, result.stderr);
      const listed = result.stdout
        .trim()
        .split('\n')
        .map((line) => line.trim().split(path.sep).join('/'));
      assert.deepEqual(listed.sort(), [...included].sort());
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });
});

describe('R13 (#23): pnpm fmt formatea en su sitio y pnpm fmt:check solo comprueba', () => {
  const scripts = readJson<RootManifest>('package.json').scripts ?? {};
  const run = (script: string, cwd: string) =>
    spawnSync('sh', ['-c', script], {
      cwd,
      encoding: 'utf8',
      env: { PATH: `${binDir}${path.delimiter}${process.env.PATH ?? ''}` },
    });

  test('los scripts de la raíz son exactamente oxfmt y oxfmt --check', () => {
    assert.equal(scripts.fmt, 'oxfmt');
    assert.equal(scripts['fmt:check'], 'oxfmt --check');
  });

  test('fmt:check falla nombrando el archivo sin tocarlo; tras fmt, fmt:check pasa', () => {
    const file = path.join('apps', 'api', 'src', 'unformatted.ts');
    const dir = scratchRepo([file]);
    try {
      const original = readFileSync(path.join(dir, file), 'utf8');
      const check = run(scripts['fmt:check'] ?? '', dir);
      assert.notEqual(check.status, 0);
      assert.ok(`${check.stdout}${check.stderr}`.includes('unformatted.ts'), check.stdout);
      assert.equal(readFileSync(path.join(dir, file), 'utf8'), original);

      const fmt = run(scripts.fmt ?? '', dir);
      assert.equal(fmt.status, 0, fmt.stderr);
      assert.equal(readFileSync(path.join(dir, file), 'utf8'), 'const a = { b: 1 };\n');
      const recheck = run(scripts['fmt:check'] ?? '', dir);
      assert.equal(recheck.status, 0, recheck.stdout);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });
});

describe('R17 (#23): .git-blame-ignore-revs lista commits completos alcanzables desde HEAD', () => {
  const git = (args: string[]) => spawnSync('git', args, { cwd: repoRoot, encoding: 'utf8' });
  const revs = (): string[] =>
    readFileSync(path.join(repoRoot, '.git-blame-ignore-revs'), 'utf8')
      .split('\n')
      .map((line) => line.trim())
      .filter((line) => line !== '' && !line.startsWith('#'));

  test('cada línea no comentada es un SHA completo de 40 caracteres hexadecimales', () => {
    const shas = revs();
    assert.ok(shas.length > 0, 'el archivo no lista ningún commit');
    for (const sha of shas) assert.match(sha, /^[0-9a-f]{40}$/);
  });

  test('cada SHA es un commit alcanzable desde HEAD (fusión sin squash ni rebase)', () => {
    for (const sha of revs()) {
      assert.equal(git(['cat-file', '-t', sha]).stdout.trim(), 'commit', sha);
      assert.equal(git(['merge-base', '--is-ancestor', sha, 'HEAD']).status, 0, `${sha} no es ancestro de HEAD`);
    }
  });
});
