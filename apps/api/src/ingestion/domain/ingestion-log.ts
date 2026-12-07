/**
 * Lista cerrada de categorías para logs y única información permitida
 * (R10): `receipt_id` cuando existe, categoría controlada y código HTTP.
 * Ni payload, ni firma, ni secretos, ni excepciones internas.
 */
export type IngestionCategory =
  | 'stored'
  | 'spooled'
  | 'rejected_auth'
  | 'rejected_validation'
  | 'rejected_limit'
  | 'disabled'
  | 'both_failed'
  | 'recovered'
  | 'recovery_failed'
  | 'spool_corrupt';

export interface IngestionLogEntry {
  readonly receipt_id?: string;
  readonly category: IngestionCategory;
  readonly httpStatus?: number;
}

export interface IngestionLogger {
  log(entry: IngestionLogEntry): void;
}
