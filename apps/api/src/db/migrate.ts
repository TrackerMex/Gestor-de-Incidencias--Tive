import { Pool } from 'pg';
import { drizzle } from 'drizzle-orm/node-postgres';
import { migrate } from 'drizzle-orm/node-postgres/migrator';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const migrationsFolder = path.join(
  path.dirname(fileURLToPath(import.meta.url)),
  '..',
  '..',
  'drizzle',
);

/** Aplica `apps/api/drizzle/` sobre la base indicada y cierra el pool (sin handles vivos). */
export async function runMigrations(connectionString: string): Promise<void> {
  const pool = new Pool({ connectionString });
  try {
    await migrate(drizzle(pool), { migrationsFolder });
  } finally {
    await pool.end();
  }
}

const invokedAsScript =
  process.argv[1] !== undefined &&
  path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);

if (invokedAsScript) {
  const connectionString = process.env.DATABASE_URL?.trim() ?? '';
  if (connectionString === '') {
    process.stderr.write('DATABASE_URL es obligatoria y no está definida\n');
    process.exit(1);
  }
  try {
    await runMigrations(connectionString);
  } catch (error) {
    process.stderr.write(
      `Migración fallida: ${error instanceof Error ? error.message : String(error)}\n`,
    );
    process.exit(1);
  }
}
