import type { DatabaseStatus } from './database-status.ts';

/**
 * Puerto: comprueba si la base de datos responde.
 * Las implementaciones viven en infrastructure.
 */
export interface DatabaseHealthProbe {
  check(): Promise<DatabaseStatus>;
}
