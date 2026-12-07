import type { AlertCatalogEntry, NewAlertCatalogEntry } from './alert-catalog-types.ts';

export type { AlertCatalogEntry, NewAlertCatalogEntry };

/** Lectura y persistencia del catálogo (la implementa `infrastructure`). */
export interface AlertCatalogRepository {
  list(): Promise<AlertCatalogEntry[]>;
  findByAlertType(alertType: string): Promise<AlertCatalogEntry | null>;
  findByAlertTypes(alertTypes: string[]): Promise<AlertCatalogEntry[]>;
  create(input: NewAlertCatalogEntry): Promise<AlertCatalogEntry>;
  update(alertType: string, input: UpdatedCatalogEntry): Promise<AlertCatalogEntry | null>;
  /** Inserta la fila por defecto para un tipo desconocido sin sobrescribir (R3). */
  ensureDefaultPending(alertType: string): Promise<void>;
}

export interface UpdatedCatalogEntry {
  readonly label: string;
  readonly severity: AlertCatalogEntry['severity'];
  readonly protocolSteps: readonly string[];
  readonly responseTargetMinutes: number;
  readonly isDefaultPending: boolean;
  readonly updatedByUserId: string | null;
}

/** Lee una severidad eventual de `alerts.raw` sin depender de #4 (R4). */
export interface SeverityOverrideReader {
  readSeverity(raw: unknown): AlertCatalogEntry['severity'] | null;
}
