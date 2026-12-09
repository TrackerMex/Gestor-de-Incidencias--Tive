import { alertCatalog } from '@/db/schema.ts';
import type { DbClient } from '@/db/client.ts';
import type { InitialCatalogEntry } from '@/alert-catalog/domain/alert-catalog-initial.ts';
import { initialCatalogEntries } from '@/alert-catalog/domain/alert-catalog-initial.ts';
/**
 * Inicializador idempotente del catálogo (R2): inserta las entradas iniciales
 * sin sobrescribir ediciones previas del `admin` (`ON CONFLICT DO NOTHING`).
 */
export async function seedAlertCatalog(db: DbClient): Promise<void> {
  for (const entry of initialCatalogEntries()) {
    try {
      await db
        .insert(alertCatalog)
        .values({
          alertType: entry.alertType,
          alertTypeId: null,
          label: entry.label,
          severity: entry.severity,
          protocolSteps: [...entry.protocolSteps],
          responseTargetMinutes: entry.responseTargetMinutes,
          isDefaultPending: false,
          updatedByUserId: null,
        })
        .onConflictDoNothing({ target: alertCatalog.alertType });
    } catch {
      throw new Error('no se pudo inicializar el catálogo de alertas');
    }
  }
}
