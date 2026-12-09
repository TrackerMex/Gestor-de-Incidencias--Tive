import { Pool } from 'pg';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { aliasHookArgs } from '../test-support/alias-hook-args.ts';

// Ayudas para los tests de integración de #2. Cada archivo de test usa su
// propia base scratch (`<base>_test_<tag>`), derivada de DATABASE_URL, para
// no pisarse. Todos los pools se cierran (sin handles vivos).

const dbNameOf = (dbUrl: string): string => new URL(dbUrl).pathname.replace(/^\//, '');

const adminUrlOf = (dbUrl: string): string => {
  const url = new URL(dbUrl);
  url.pathname = '/postgres';
  return url.toString();
};

export function scratchDatabaseUrl(tag: string): string {
  const base = process.env.DATABASE_URL ?? '';
  const url = new URL(base);
  const stem = dbNameOf(base).replace(/_test.*$/, '') || 'tive';
  url.pathname = `/${stem}_test_${tag}`;
  return url.toString();
}

/** Crea la base scratch vacía (borrándola antes si quedó de una ejecución previa). */
export async function createScratchDb(dbUrl: string): Promise<void> {
  const admin = new Pool({ connectionString: adminUrlOf(dbUrl) });
  try {
    const name = dbNameOf(dbUrl).replace(/"/g, '""');
    await admin.query(`DROP DATABASE IF EXISTS "${name}"`);
    await admin.query(`CREATE DATABASE "${name}"`);
  } finally {
    await admin.end();
  }
}

export async function dropScratchDb(dbUrl: string): Promise<void> {
  const admin = new Pool({ connectionString: adminUrlOf(dbUrl) });
  try {
    const name = dbNameOf(dbUrl).replace(/"/g, '""');
    await admin.query(`DROP DATABASE IF EXISTS "${name}"`);
  } finally {
    await admin.end();
  }
}

/** Ejecuta `db:migrate` contra la base indicada en un proceso hijo. Devuelve su exit code. */
export function runDbMigrate(dbUrl: string): number {
  const migrateScript = path.join(
    path.dirname(fileURLToPath(import.meta.url)),
    'migrate.ts',
  );
  const result = spawnSync(process.execPath, [...aliasHookArgs, migrateScript], {
    encoding: 'utf8',
    env: { ...process.env, DATABASE_URL: dbUrl },
  });
  if (result.status !== 0) {
    process.stdout.write(result.stdout);
    process.stderr.write(result.stderr);
  }
  return result.status ?? -1;
}

/** Foto del esquema (tablas + columnas + tipos) para detectar cambios. */
export async function schemaSnapshot(dbUrl: string): Promise<string> {
  const pool = new Pool({ connectionString: dbUrl });
  try {
    const { rows } = await pool.query(
      `SELECT table_name, column_name, data_type, is_nullable, column_default
       FROM information_schema.columns
       WHERE table_schema = 'public'
       ORDER BY table_name, column_name`,
    );
    return JSON.stringify(rows);
  } finally {
    await pool.end();
  }
}
