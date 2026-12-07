import { alertCatalog } from '../../db/schema.ts';
import type { DbClient } from '../../db/client.ts';
import type { AlertSeverity } from '../domain/alert-catalog-types.ts';

export interface InitialCatalogEntry {
  readonly alertType: string;
  readonly label: string;
  readonly severity: AlertSeverity;
  readonly protocolSteps: readonly string[];
  readonly responseTargetMinutes: number;
}

/**
 * Valores iniciales de la maqueta (decisión 8 de #12): Crítica 5 min para
 * temperatura, impacto/shock y luz; Relevante 10 min para geocerca, humedad,
 * presión y retraso; Ordinaria 30 min para batería, conectividad y parada.
 * Los códigos exactos `AlertType`/`AlertTypeId` quedan por confirmar en #4,
 * por eso `alertTypeId` se inserta a null.
 */
export function initialCatalogEntries(): InitialCatalogEntry[] {
  return [
    {
      alertType: 'temperature',
      label: 'Temperatura',
      severity: 'critica',
      protocolSteps: [
        'Revisar la evolución de la gráfica y la última lectura',
        'Confirmar la ubicación y el estado del envío',
        'Escalar al responsable si supera el umbral acordado',
      ],
      responseTargetMinutes: 5,
    },
    {
      alertType: 'shock',
      label: 'Impacto/shock',
      severity: 'critica',
      protocolSteps: [
        'Revisar la hora y la ubicación del impacto',
        'Comprobar el estado del envío y su embalaje',
        'Escalar al responsable si hay daños',
      ],
      responseTargetMinutes: 5,
    },
    {
      alertType: 'light',
      label: 'Luz',
      severity: 'critica',
      protocolSteps: [
        'Revisar la hora y la ubicación de la apertura',
        'Confirmar que el envío sigue precintado',
        'Escalar al responsable si hay manipulación',
      ],
      responseTargetMinutes: 5,
    },
    {
      alertType: 'geofence',
      label: 'Geocerca',
      severity: 'relevante',
      protocolSteps: [
        'Revisar la ubicación actual frente a la ruta prevista',
        'Confirmar la hora de entrada o salida de la zona',
        'Avisar al responsable si el envío se desvía',
      ],
      responseTargetMinutes: 10,
    },
    {
      alertType: 'humidity',
      label: 'Humedad',
      severity: 'relevante',
      protocolSteps: [
        'Revisar la evolución de la humedad en la gráfica',
        'Confirmar las condiciones del contenedor',
        'Escalar si supera el umbral acordado',
      ],
      responseTargetMinutes: 10,
    },
    {
      alertType: 'pressure',
      label: 'Presión',
      severity: 'relevante',
      protocolSteps: [
        'Revisar la evolución de la presión en la gráfica',
        'Confirmar la integridad del contenedor',
        'Escalar si supera el umbral acordado',
      ],
      responseTargetMinutes: 10,
    },
    {
      alertType: 'delay',
      label: 'Retraso',
      severity: 'relevante',
      protocolSteps: [
        'Revisar la última transmisión y su ubicación',
        'Confirmar el estado del envío con el transportista',
        'Actualizar el seguimiento en las observaciones',
      ],
      responseTargetMinutes: 10,
    },
    {
      alertType: 'battery',
      label: 'Batería',
      severity: 'ordinaria',
      protocolSteps: [
        'Revisar el nivel de batería en la gráfica',
        'Confirmar que el dispositivo sigue transmitiendo',
        'Programar la recarga o el reemplazo',
      ],
      responseTargetMinutes: 30,
    },
    {
      alertType: 'connectivity',
      label: 'Conectividad',
      severity: 'ordinaria',
      protocolSteps: [
        'Revisar la última transmisión y su ubicación',
        'Confirmar la cobertura en la zona',
        'Escalar si el silencio se prolonga',
      ],
      responseTargetMinutes: 30,
    },
    {
      alertType: 'stop',
      label: 'Parada',
      severity: 'ordinaria',
      protocolSteps: [
        'Revisar la ubicación y la duración de la parada',
        'Confirmar que la parada estaba prevista',
        'Avisar al responsable si es inesperada',
      ],
      responseTargetMinutes: 30,
    },
  ];
}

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
