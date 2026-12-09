import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { CONFIG_ENV_VARS, ConfigError, loadConfig } from './config.ts';
import { aliasHookArgs } from '@/test-support/alias-hook-args.ts';

const mainPath = fileURLToPath(new URL('../main.ts', import.meta.url));
const envExamplePath = fileURLToPath(new URL('../../../../.env.example', import.meta.url));
const configSourcePath = fileURLToPath(new URL('./config.ts', import.meta.url));

const DATABASE_URL = 'postgres://tive:tive@localhost:5432/tive';

/** Lanza main.ts sin .env y con solo el entorno indicado (más PATH). */
const runMain = (env: Record<string, string>) =>
  spawnSync(process.execPath, [...aliasHookArgs, mainPath], {
    encoding: 'utf8',
    env: { PATH: process.env.PATH ?? '', ...env },
    timeout: 10_000,
  });

describe('R9: configuración solo desde variables de entorno', () => {
  test('lee DATABASE_URL y aplica PORT=3000 y HEALTH_DB_TIMEOUT_MS=2000 por defecto', () => {
    assert.deepEqual(loadConfig({ DATABASE_URL }), {
      databaseUrl: DATABASE_URL,
      port: 3000,
      healthDbTimeoutMs: 2000,
      ingestion: {
        webhookSecret: undefined,
        spoolDir: undefined,
        dbTimeoutMs: 2000,
        recoveryIntervalMs: 5000,
      },
      worker: {
        enabled: true,
        pollIntervalMs: 5000,
        batchSize: 100,
        maxAttempts: 5,
      },
    });
  });

  test('respeta PORT y HEALTH_DB_TIMEOUT_MS cuando están definidas', () => {
    assert.deepEqual(loadConfig({ DATABASE_URL, PORT: '8080', HEALTH_DB_TIMEOUT_MS: '500' }), {
      databaseUrl: DATABASE_URL,
      port: 8080,
      healthDbTimeoutMs: 500,
      ingestion: {
        webhookSecret: undefined,
        spoolDir: undefined,
        dbTimeoutMs: 2000,
        recoveryIntervalMs: 5000,
      },
      worker: {
        enabled: true,
        pollIntervalMs: 5000,
        batchSize: 100,
        maxAttempts: 5,
      },
    });
  });

  test('DATABASE_URL ausente o vacía lanza ConfigError que nombra la variable', () => {
    for (const env of [{}, { DATABASE_URL: '' }, { DATABASE_URL: '   ' }]) {
      assert.throws(
        () => loadConfig(env),
        (error: unknown) => {
          assert.ok(error instanceof ConfigError);
          assert.match(error.message, /DATABASE_URL/);
          return true;
        },
      );
    }
  });

  test('PORT o HEALTH_DB_TIMEOUT_MS inválidas lanzan ConfigError sin incluir el valor', () => {
    const cases: Array<[string, Record<string, string>]> = [
      ['PORT', { DATABASE_URL, PORT: 'abc-secret' }],
      ['PORT', { DATABASE_URL, PORT: '70000' }],
      ['HEALTH_DB_TIMEOUT_MS', { DATABASE_URL, HEALTH_DB_TIMEOUT_MS: '-5' }],
      ['HEALTH_DB_TIMEOUT_MS', { DATABASE_URL, HEALTH_DB_TIMEOUT_MS: 'pronto' }],
    ];
    for (const [name, env] of cases) {
      assert.throws(
        () => loadConfig(env),
        (error: unknown) => {
          assert.ok(error instanceof ConfigError);
          assert.match(error.message, new RegExp(name));
          const value = env[name] ?? '';
          assert.equal(error.message.includes(value), false, `el mensaje incluye "${value}"`);
          return true;
        },
      );
    }
  });

  test('main.ts aborta con exit code ≠ 0 sin DATABASE_URL, nombrándola y sin imprimir valores', () => {
    for (const databaseUrl of [undefined, '']) {
      const env: Record<string, string> = {
        PORT: '4567',
        HEALTH_DB_TIMEOUT_MS: '1234',
        TIVE_SENTINEL_SECRET: 'sentinel-value-xyz',
      };
      if (databaseUrl !== undefined) env.DATABASE_URL = databaseUrl;
      const result = runMain(env);
      const output = `${result.stdout}${result.stderr}`;
      assert.equal(typeof result.status, 'number', 'main.ts debe terminar por sí solo');
      assert.notEqual(result.status, 0);
      assert.equal(output.includes('ERR_MODULE_NOT_FOUND'), false, output);
      assert.match(output, /DATABASE_URL/);
      for (const value of ['4567', '1234', 'sentinel-value-xyz']) {
        assert.equal(output.includes(value), false, `la salida imprime "${value}"`);
      }
    }
  });

  test('toda variable que lee el módulo de configuración está en .env.example con valor de ejemplo', () => {
    const source = readFileSync(configSourcePath, 'utf8');
    const read = new Set([...source.matchAll(/\benv\.([A-Z][A-Z0-9_]*)/g)].map((m) => m[1]));
    assert.deepEqual([...read].sort(), [...CONFIG_ENV_VARS].sort());

    const example = readFileSync(envExamplePath, 'utf8');
    const declared = new Map(
      [...example.matchAll(/^([A-Z][A-Z0-9_]*)=(.*)$/gm)].map((m) => [m[1], (m[2] ?? '').trim()]),
    );
    for (const name of CONFIG_ENV_VARS) {
      assert.ok(declared.has(name), `${name} falta en .env.example`);
      assert.notEqual(declared.get(name), '', `${name} no tiene valor de ejemplo en .env.example`);
    }
  });
});

describe('R3: sección opcional de ingesta (sin secreto la API arranca con el webhook cerrado)', () => {
  test('sin secreto la ingesta queda deshabilitada pero DATABASE_URL sigue siendo obligatoria', () => {
    for (const secret of [undefined, '', '   ']) {
      const env: Record<string, string | undefined> = { DATABASE_URL };
      if (secret !== undefined) env['TIVE_WEBHOOK_SECRET'] = secret;
      assert.equal(loadConfig(env).ingestion.webhookSecret, undefined);
    }
    assert.throws(() => loadConfig({}), ConfigError);
  });

  test('con secreto pero sin directorio, la carga falla nombrando INGESTION_SPOOL_DIR sin valores', () => {
    for (const spool of [undefined, '', '   ']) {
      const env: Record<string, string | undefined> = {
        DATABASE_URL,
        TIVE_WEBHOOK_SECRET: 's3cret',
      };
      if (spool !== undefined) env['INGESTION_SPOOL_DIR'] = spool;
      assert.throws(
        () => loadConfig(env),
        (error: unknown) => {
          assert.ok(error instanceof ConfigError);
          assert.match(error.message, /INGESTION_SPOOL_DIR/);
          assert.equal(error.message.includes('s3cret'), false);
          return true;
        },
      );
    }
  });

  test('sin secreto no se exige directorio y la ingesta queda deshabilitada', () => {
    assert.equal(loadConfig({ DATABASE_URL }).ingestion.spoolDir, undefined);
  });

  test('secreto y directorio personalizados se respetan', () => {
    const config = loadConfig({
      DATABASE_URL,
      TIVE_WEBHOOK_SECRET: '  s3cret  ',
      INGESTION_SPOOL_DIR: '/var/lib/tive/spool',
    });
    assert.equal(config.ingestion.webhookSecret, 's3cret');
    assert.equal(config.ingestion.spoolDir, '/var/lib/tive/spool');
  });

  test('plazos de ingesta con valores y defectos', () => {
    assert.deepEqual(loadConfig({ DATABASE_URL }).ingestion.dbTimeoutMs, 2000);
    assert.deepEqual(loadConfig({ DATABASE_URL }).ingestion.recoveryIntervalMs, 5000);
    const config = loadConfig({
      DATABASE_URL,
      INGESTION_DB_TIMEOUT_MS: '1500',
      INGESTION_RECOVERY_INTERVAL_MS: '10000',
    });
    assert.equal(config.ingestion.dbTimeoutMs, 1500);
    assert.equal(config.ingestion.recoveryIntervalMs, 10000);
  });

  test('plazos de ingesta inválidos lanzan ConfigError sin incluir el valor', () => {
    const cases: Array<[string, Record<string, string>]> = [
      ['INGESTION_DB_TIMEOUT_MS', { DATABASE_URL, INGESTION_DB_TIMEOUT_MS: 'pronto' }],
      ['INGESTION_DB_TIMEOUT_MS', { DATABASE_URL, INGESTION_DB_TIMEOUT_MS: '9999999' }],
      ['INGESTION_RECOVERY_INTERVAL_MS', { DATABASE_URL, INGESTION_RECOVERY_INTERVAL_MS: '-5' }],
    ];
    for (const [name, env] of cases) {
      assert.throws(
        () => loadConfig(env),
        (error: unknown) => {
          assert.ok(error instanceof ConfigError);
          assert.match(error.message, new RegExp(name));
          const value = env[name] ?? '';
          assert.equal(error.message.includes(value) && value !== '', false);
          return true;
        },
      );
    }
  });
});
