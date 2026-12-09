import { eq, inArray } from 'drizzle-orm';
import { alertCatalog } from '@/db/schema.ts';
import type { DbClient } from '@/db/client.ts';
import type {
  AlertCatalogRepository,
  UpdatedCatalogEntry,
} from '@/alert-catalog/domain/alert-catalog-ports.ts';
import type { AlertCatalogEntry, NewAlertCatalogEntry } from '@/alert-catalog/domain/alert-catalog-types.ts';
import { DEFAULT_CATALOG_ENTRY } from '@/alert-catalog/domain/alert-catalog-types.ts';
import { DuplicateCatalogEntryError } from '@/alert-catalog/domain/alert-catalog-errors.ts';
import { seedAlertCatalog } from './seed-catalog.ts';

/** Código SQLSTATE de unicidad anidado en `cause` por drizzle. */
const pgCode = (error: unknown): string | undefined => {
  if (typeof error !== 'object' || error === null || !('cause' in error)) return undefined;
  const cause = (error as { cause?: unknown }).cause;
  if (typeof cause !== 'object' || cause === null || !('code' in cause)) return undefined;
  return typeof (cause as { code?: unknown }).code === 'string' ? (cause as { code: string }).code : undefined;
};

const toEntry = (row: typeof alertCatalog.$inferSelect): AlertCatalogEntry => ({
  id: row.id,
  alertType: row.alertType,
  alertTypeId: row.alertTypeId,
  label: row.label,
  severity: row.severity as AlertCatalogEntry['severity'],
  protocolSteps: Array.isArray(row.protocolSteps) ? (row.protocolSteps as string[]) : [],
  responseTargetMinutes: row.responseTargetMinutes,
  isDefaultPending: row.isDefaultPending,
  updatedAt: row.updatedAt,
});

/** Persistencia del catálogo sobre `alert_catalog` sin filtrar secretos en errores. */
export class DrizzleAlertCatalogRepository implements AlertCatalogRepository {
  private readonly db: DbClient;
  private seeded = false;

  constructor(db: DbClient) {
    this.db = db;
  }

  /**
   * Garantiza los valores iniciales de la maqueta antes de leer (R2): el arranque
   * de la API nunca se bloquea por la base (ver `main.boot.test.ts`) y la primera
   * lectura con base disponible deja el catálogo completo.
   */
  private async ensureSeeded(): Promise<void> {
    if (this.seeded) return;
    await seedAlertCatalog(this.db);
    this.seeded = true;
  }

  async list(): Promise<AlertCatalogEntry[]> {
    await this.ensureSeeded();
    const rows = await this.db.select().from(alertCatalog).orderBy(alertCatalog.alertType);
    return rows.map(toEntry);
  }

  async findByAlertType(alertType: string): Promise<AlertCatalogEntry | null> {
    await this.ensureSeeded();
    const rows = await this.db.select().from(alertCatalog).where(eq(alertCatalog.alertType, alertType)).limit(1);
    const row = rows[0];
    return row === undefined ? null : toEntry(row);
  }

  async findByAlertTypes(alertTypes: string[]): Promise<AlertCatalogEntry[]> {
    if (alertTypes.length === 0) return [];
    await this.ensureSeeded();
    const rows = await this.db.select().from(alertCatalog).where(inArray(alertCatalog.alertType, alertTypes));
    return rows.map(toEntry);
  }

  async create(input: NewAlertCatalogEntry): Promise<AlertCatalogEntry> {
    try {
      const inserted = await this.db
        .insert(alertCatalog)
        .values({
          alertType: input.alertType,
          alertTypeId: input.alertTypeId ?? null,
          label: input.label,
          severity: input.severity,
          protocolSteps: [...input.protocolSteps],
          responseTargetMinutes: input.responseTargetMinutes,
          isDefaultPending: input.isDefaultPending,
          updatedByUserId: input.updatedByUserId ?? null,
        })
        .returning();
      const row = inserted[0];
      if (row === undefined) throw new Error('no se creó la entrada del catálogo');
      return toEntry(row);
    } catch (error) {
      if (pgCode(error) === '23505') {
        throw new DuplicateCatalogEntryError('el tipo de alerta ya está registrado');
      }
      // Nunca filtrar valores: el mensaje de drizzle incluye los parámetros.
      throw new Error('no se pudo crear la entrada del catálogo');
    }
  }

  async update(alertType: string, input: UpdatedCatalogEntry): Promise<AlertCatalogEntry | null> {
    try {
      const updated = await this.db
        .update(alertCatalog)
        .set({
          label: input.label,
          severity: input.severity,
          protocolSteps: [...input.protocolSteps],
          responseTargetMinutes: input.responseTargetMinutes,
          isDefaultPending: input.isDefaultPending,
          updatedByUserId: input.updatedByUserId,
          updatedAt: new Date(),
        })
        .where(eq(alertCatalog.alertType, alertType))
        .returning();
      const row = updated[0];
      return row === undefined ? null : toEntry(row);
    } catch {
      throw new Error('no se pudo actualizar la entrada del catálogo');
    }
  }

  async ensureDefaultPending(alertType: string): Promise<void> {
    try {
      await this.db
        .insert(alertCatalog)
        .values({
          alertType,
          alertTypeId: null,
          label: alertType,
          severity: DEFAULT_CATALOG_ENTRY.severity,
          protocolSteps: [...DEFAULT_CATALOG_ENTRY.protocolSteps],
          responseTargetMinutes: DEFAULT_CATALOG_ENTRY.responseTargetMinutes,
          isDefaultPending: true,
          updatedByUserId: null,
        })
        .onConflictDoNothing({ target: alertCatalog.alertType });
    } catch {
      throw new Error('no se pudo materializar la entrada pendiente');
    }
  }
}
