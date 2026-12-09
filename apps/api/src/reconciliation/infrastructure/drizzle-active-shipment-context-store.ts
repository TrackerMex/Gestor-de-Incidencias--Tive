import type { DbClient } from '@/db/client.ts';
import { reconciliationActiveShipmentContext } from '@/db/schema.ts';
import type {
  ActiveShipmentContextReader,
  ActiveShipmentContextStore,
} from '@/reconciliation/domain/reconciliation-ports.ts';
import type { ActiveShipmentSnapshot } from '@/reconciliation/domain/reconciliation-types.ts';
import type { ActiveShipmentEntry } from '@/reconciliation/domain/reconciliation-types.ts';

const isRecord = (value: unknown): value is Record<string, unknown> => typeof value === 'object' && value !== null;

const dateOrNull = (value: unknown): Date | null => {
  if (typeof value !== 'string') return null;
  const time = Date.parse(value);
  return Number.isNaN(time) ? null : new Date(time);
};

const nonEmptyString = (value: unknown): string | null => (typeof value === 'string' && value !== '' ? value : null);

const parseSnapshot = (accountId: string, observedAt: Date, value: unknown): ActiveShipmentSnapshot | null => {
  if (!isRecord(value)) return null;
  const shipments = value['shipments'];
  if (!Array.isArray(shipments)) return null;
  const entries: ActiveShipmentEntry[] = [];
  for (const item of shipments) {
    if (!isRecord(item)) return null;
    const shipmentId = nonEmptyString(item['shipmentId']);
    if (shipmentId === null) return null;
    const devices = item['devices'];
    if (!Array.isArray(devices)) return null;
    const parsedDevices: Array<{ deviceId: string; activeSince: Date; transmissionIntervalMinutes: number | null }> =
      [];
    for (const device of devices) {
      if (!isRecord(device)) return null;
      const deviceId = nonEmptyString(device['deviceId']);
      const activeSince = dateOrNull(device['activeSince']);
      if (deviceId === null || activeSince === null) return null;
      const interval = device['transmissionIntervalMinutes'];
      parsedDevices.push({
        deviceId,
        activeSince,
        transmissionIntervalMinutes:
          typeof interval === 'number' && Number.isFinite(interval) && interval > 0 ? interval : null,
      });
    }
    entries.push({
      shipmentId,
      publicShipmentId: typeof item['publicShipmentId'] === 'string' ? item['publicShipmentId'] : null,
      startedAt: dateOrNull(item['startedAt']),
      devices: parsedDevices,
      devicesUnknown: item['devicesUnknown'] === true,
    });
  }
  return { accountId, observedAt, shipments: entries };
};

/**
 * Instantánea de envíos activos por cuenta (R10): reemplazo atómico de la
 * fila al terminar la consulta y el enriquecimiento; la lectura alimenta al
 * lector local de #8. Una fila corrupta se lee como ausencia.
 */
export class DrizzleActiveShipmentContextStore implements ActiveShipmentContextStore, ActiveShipmentContextReader {
  private readonly db: DbClient;

  constructor(db: DbClient) {
    this.db = db;
  }

  async saveSnapshot(snapshot: ActiveShipmentSnapshot): Promise<void> {
    const payload = {
      v: 1,
      accountId: snapshot.accountId,
      observedAt: snapshot.observedAt.toISOString(),
      shipments: snapshot.shipments.map((entry) => ({
        shipmentId: entry.shipmentId,
        publicShipmentId: entry.publicShipmentId,
        startedAt: entry.startedAt?.toISOString() ?? null,
        devicesUnknown: entry.devicesUnknown,
        devices: entry.devices.map((device) => ({
          deviceId: device.deviceId,
          activeSince: device.activeSince.toISOString(),
          transmissionIntervalMinutes: device.transmissionIntervalMinutes,
        })),
      })),
    };
    await this.db
      .insert(reconciliationActiveShipmentContext)
      .values({ accountId: snapshot.accountId, observedAt: snapshot.observedAt, snapshot: payload })
      .onConflictDoUpdate({
        target: reconciliationActiveShipmentContext.accountId,
        set: { observedAt: snapshot.observedAt, snapshot: payload, updatedAt: new Date() },
      });
  }

  async loadSnapshot(): Promise<ActiveShipmentSnapshot | null> {
    const rows = await this.db
      .select({
        accountId: reconciliationActiveShipmentContext.accountId,
        observedAt: reconciliationActiveShipmentContext.observedAt,
        snapshot: reconciliationActiveShipmentContext.snapshot,
      })
      .from(reconciliationActiveShipmentContext)
      .limit(2);
    if (rows.length !== 1) return null;
    const row = rows[0] as { accountId: string; observedAt: Date; snapshot: unknown };
    if (isRecord(row.snapshot) && typeof row.snapshot['accountId'] === 'string') {
      return parseSnapshot(row.snapshot['accountId'], row.observedAt, row.snapshot);
    }
    return parseSnapshot(row.accountId, row.observedAt, row.snapshot);
  }
}
