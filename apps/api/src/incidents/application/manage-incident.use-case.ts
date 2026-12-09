import type { AlertLifecycleIdentity, IncidentLifecycle } from '@/incidents/domain/incident-lifecycle.ts';
import type { IncidentRecords } from '@/incidents/domain/incident-records.ts';

const detailOf = (alert: AlertLifecycleIdentity, isClosed: boolean): Record<string, unknown> => ({
  alert_id: alert.alertId,
  is_closed: isClosed,
  source: alert.source,
});

/**
 * Ciclo de vida de incidencias dirigido por estado (R6, R7, H1 vinculante):
 * una incidencia existe por `alert_id`; `closed_at` solo se fija (nunca se
 * limpia); `status` nunca cambia por el worker. Cada transición añade como
 * mucho un evento, así que el reproceso es idempotente en cualquier orden.
 */
export function createIncidentLifecycle(records: IncidentRecords): IncidentLifecycle {
  return {
    async openFromAlert(alert: AlertLifecycleIdentity): Promise<void> {
      const existing = await records.findByAlertId(alert.alertId);
      if (existing === null) {
        const id = await records.create({
          alertId: alert.alertId,
          deviceId: alert.deviceId,
          shipmentId: alert.shipmentId,
          openedAt: alert.occurredAt,
        });
        await records.addEvent({
          incidentId: id,
          kind: 'opened',
          occurredAt: alert.occurredAt,
          detail: detailOf(alert, false),
        });
        return;
      }
      if (alert.occurredAt < existing.openedAt) {
        await records.correctOpenedAt(existing.id, alert.occurredAt);
      }
      if (!(await records.hasEvent(existing.id, 'opened'))) {
        await records.addEvent({
          incidentId: existing.id,
          kind: 'opened',
          occurredAt: alert.occurredAt,
          detail: detailOf(alert, false),
        });
      }
    },

    async closeFromAlert(alert: AlertLifecycleIdentity): Promise<void> {
      let record = await records.findByAlertId(alert.alertId);
      if (record === null) {
        const id = await records.create({
          alertId: alert.alertId,
          deviceId: alert.deviceId,
          shipmentId: alert.shipmentId,
          openedAt: alert.occurredAt,
        });
        record = { id, status: 'open', openedAt: alert.occurredAt, closedAt: null };
      }
      if (record.closedAt === null) {
        await records.setClosedAt(record.id, alert.occurredAt);
        await records.addEvent({
          incidentId: record.id,
          kind: 'closed',
          occurredAt: alert.occurredAt,
          detail: detailOf(alert, true),
        });
      }
    },
  };
}
