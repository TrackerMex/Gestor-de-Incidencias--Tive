import { Pool } from 'pg';
import { drizzle, type NodePgDatabase } from 'drizzle-orm/node-postgres';
import * as schema from './schema.ts';

export type DbClient = NodePgDatabase<typeof schema>;

/** Crea el cliente Drizzle sobre un `Pool` ya existente (lo crea y cierra `main.ts`). */
export function createDbClient(pool: Pool): DbClient {
  return drizzle(pool, { schema });
}
