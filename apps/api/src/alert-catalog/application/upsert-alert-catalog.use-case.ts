import type { AlertCatalogEntry, AlertCatalogRepository } from '@/alert-catalog/domain/alert-catalog-ports.ts';
import { ALERT_SEVERITIES } from '@/alert-catalog/domain/alert-catalog-types.ts';
import { DuplicateCatalogEntryError, InvalidCatalogEntryError } from '@/alert-catalog/domain/alert-catalog-errors.ts';
import type { AuditLogger } from '@/auth/domain/auth-ports.ts';

export interface UpsertCatalogInput {
  readonly alertType: string;
  readonly label: string;
  readonly severity: string;
  readonly protocolSteps: readonly string[];
  readonly responseTargetMinutes: number;
}

export interface UpsertCatalogResult {
  readonly entry: AlertCatalogEntry;
  readonly created: boolean;
}

/**
 * Crea o actualiza una entrada fijando `isDefaultPending = false` (R6) y
 * auditando el resumen del cambio en `audit_log` (R7). El `alertTypeId`
 * queda a null hasta que #4 confirme los códigos de Tive.
 */
export class UpsertAlertCatalogEntry {
  private readonly catalog: AlertCatalogRepository;
  private readonly audit: AuditLogger;

  constructor(catalog: AlertCatalogRepository, audit: AuditLogger) {
    this.catalog = catalog;
    this.audit = audit;
  }

  async execute(input: UpsertCatalogInput, actorId: string): Promise<UpsertCatalogResult> {
    const alertType = typeof input.alertType === 'string' ? input.alertType : '';
    const label = typeof input.label === 'string' ? input.label.trim() : '';
    if (alertType === '' || label === '') {
      throw new InvalidCatalogEntryError('alertType y label son obligatorios');
    }
    if (!ALERT_SEVERITIES.includes(input.severity as AlertCatalogEntry['severity'])) {
      throw new InvalidCatalogEntryError('severity debe ser critica, relevante u ordinaria');
    }
    const severity = input.severity as AlertCatalogEntry['severity'];
    if (
      !Array.isArray(input.protocolSteps) ||
      input.protocolSteps.length === 0 ||
      input.protocolSteps.some((step) => typeof step !== 'string' || step.trim() === '')
    ) {
      throw new InvalidCatalogEntryError('protocolSteps debe ser un array no vacío de strings no vacíos');
    }
    const protocolSteps = input.protocolSteps.map((step) => step.trim());
    if (!Number.isInteger(input.responseTargetMinutes) || input.responseTargetMinutes <= 0) {
      throw new InvalidCatalogEntryError('responseTargetMinutes debe ser un entero mayor que 0');
    }
    const existing = await this.catalog.findByAlertType(alertType);
    if (existing === null) {
      let created: AlertCatalogEntry;
      try {
        created = await this.catalog.create({
          alertType,
          alertTypeId: null,
          label,
          severity,
          protocolSteps,
          responseTargetMinutes: input.responseTargetMinutes,
          isDefaultPending: false,
          updatedByUserId: actorId,
        });
      } catch (error) {
        if (error instanceof DuplicateCatalogEntryError) throw error;
        throw new Error('no se pudo crear la entrada del catálogo');
      }
      await this.audit.log({
        actorUserId: actorId,
        action: 'alert_catalog:create',
        targetId: alertType,
        detail: {
          severity: { previous: null, current: severity },
          responseTargetMinutes: { previous: null, current: input.responseTargetMinutes },
          protocolSteps: { previousCount: 0, currentCount: protocolSteps.length },
        },
      });
      return { entry: created, created: true };
    }
    const updated = await this.catalog.update(alertType, {
      label,
      severity,
      protocolSteps,
      responseTargetMinutes: input.responseTargetMinutes,
      isDefaultPending: false,
      updatedByUserId: actorId,
    });
    if (updated === null) {
      throw new Error('no se pudo actualizar la entrada del catálogo');
    }
    await this.audit.log({
      actorUserId: actorId,
      action: 'alert_catalog:update',
      targetId: alertType,
      detail: {
        severity: { previous: existing.severity, current: severity },
        responseTargetMinutes: { previous: existing.responseTargetMinutes, current: input.responseTargetMinutes },
        protocolSteps: { previousCount: existing.protocolSteps.length, currentCount: protocolSteps.length },
      },
    });
    return { entry: updated, created: false };
  }
}
