/** Estado de la base de datos tal como lo ve la comprobación de salud. */
export type DatabaseStatus = 'up' | 'down';

/** Resultado de comprobar la salud de la API. */
export interface HealthReport {
  readonly database: DatabaseStatus;
}
