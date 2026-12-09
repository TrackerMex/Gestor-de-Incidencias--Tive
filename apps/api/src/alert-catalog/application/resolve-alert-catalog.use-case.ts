import type { AlertCatalogRepository, SeverityOverrideReader } from '@/alert-catalog/domain/alert-catalog-ports.ts';
import { DEFAULT_CATALOG_ENTRY, type ResolvedAlertCatalog } from '@/alert-catalog/domain/alert-catalog-types.ts';
import { ALERT_SEVERITIES } from '@/alert-catalog/domain/alert-catalog-types.ts';

export interface ResolveInput {
  readonly alertType: string | null;
  readonly raw?: unknown;
}

/**
 * Resuelve la severidad de un `alertType` (R3, R4): si no existe en el
 * catálogo lo materializa como pendiente con el valor por defecto (R3);
 * si `raw` trae una severidad válida la usa manteniendo protocolo y meta (R4).
 */
export class ResolveAlertCatalogEntry {
  private readonly catalog: AlertCatalogRepository;
  private readonly overrides: SeverityOverrideReader;

  constructor(catalog: AlertCatalogRepository, overrides: SeverityOverrideReader) {
    this.catalog = catalog;
    this.overrides = overrides;
  }

  async execute(input: ResolveInput): Promise<ResolvedAlertCatalog> {
    if (input.alertType === null) {
      return {
        alertType: null,
        label: null,
        severity: null,
        protocolSteps: [],
        responseTargetMinutes: null,
        catalogPending: false,
      };
    }
    const stored = await this.catalog.findByAlertType(input.alertType);
    if (stored === null) {
      await this.catalog.ensureDefaultPending(input.alertType);
      return {
        alertType: input.alertType,
        label: input.alertType,
        severity: this.validOverride(input.raw) ?? DEFAULT_CATALOG_ENTRY.severity,
        protocolSteps: [...DEFAULT_CATALOG_ENTRY.protocolSteps],
        responseTargetMinutes: DEFAULT_CATALOG_ENTRY.responseTargetMinutes,
        catalogPending: true,
      };
    }
    return {
      alertType: stored.alertType,
      label: stored.label,
      severity: this.validOverride(input.raw) ?? stored.severity,
      protocolSteps: [...stored.protocolSteps],
      responseTargetMinutes: stored.responseTargetMinutes,
      catalogPending: stored.isDefaultPending,
    };
  }

  private validOverride(raw: unknown): ResolvedAlertCatalog['severity'] {
    if (raw === undefined) return null;
    const severity = this.overrides.readSeverity(raw);
    if (severity === null || !ALERT_SEVERITIES.includes(severity)) return null;
    return severity;
  }
}
