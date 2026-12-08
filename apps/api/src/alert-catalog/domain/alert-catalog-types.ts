/** Severidades del catálogo (decisión 8: valores de la maqueta). */
export type AlertSeverity = 'critica' | 'relevante' | 'ordinaria';

export const ALERT_SEVERITIES: readonly AlertSeverity[] = ['critica', 'relevante', 'ordinaria'];

/** Entrada del catálogo sin secretos (lo que viaja en respuestas). */
export interface AlertCatalogEntry {
  readonly id: string;
  readonly alertType: string;
  readonly alertTypeId: number | null;
  readonly label: string;
  readonly severity: AlertSeverity;
  readonly protocolSteps: readonly string[];
  readonly responseTargetMinutes: number;
  readonly isDefaultPending: boolean;
  readonly updatedAt: Date;
}

export interface NewAlertCatalogEntry {
  readonly alertType: string;
  readonly alertTypeId?: number | null;
  readonly label: string;
  readonly severity: AlertSeverity;
  readonly protocolSteps: readonly string[];
  readonly responseTargetMinutes: number;
  readonly isDefaultPending: boolean;
  readonly updatedByUserId?: string | null;
}

/** Severidad resuelta para la proyección pública (R4, R5). */
export interface ResolvedAlertCatalog {
  readonly alertType: string | null;
  /** Etiqueta de presentación del tipo (R4 de #13 la usa en el anuncio). */
  readonly label: string | null;
  readonly severity: AlertSeverity | null;
  readonly protocolSteps: readonly string[];
  readonly responseTargetMinutes: number | null;
  readonly catalogPending: boolean;
}

/** Valor por defecto para tipos desconocidos (decisión 9: Relevante, 10 min). */
export const DEFAULT_CATALOG_ENTRY = {
  severity: 'relevante',
  responseTargetMinutes: 10,
  protocolSteps: [
    'Revisar el detalle de la incidencia y sus lecturas',
    'Confirmar la ubicación y el estado del envío',
    'Completar la ficha del tipo de alerta en el catálogo',
  ],
  isDefaultPending: true,
} as const;
