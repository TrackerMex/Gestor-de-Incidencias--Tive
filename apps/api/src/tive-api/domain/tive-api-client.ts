import type {
  Account,
  AlertResolutionStatus,
  Device,
  DeviceAlertsParams,
  DeviceStatus,
  ListShipmentsParams,
  Shipment,
  ShipmentStatus,
  ShipmentStatusOptions,
  TimeRange,
  TiveAlert,
  TrackerDataParams,
  TrackerDataPoint,
} from './tive-types.ts';

/**
 * Puerto del cliente REST de Tive (`docs/tive/api.md`). Lo consumen los casos
 * de uso de #7 y #10; `shipmentId`/`alertId`/`deviceId` son opacos
 * (`encodeURIComponent` en la implementación).
 */
export interface TiveReadControl {
  readonly signal: AbortSignal;
  readonly remainingMs: () => number;
}

export interface TiveApiClient {
  listAccounts(): Promise<Account[]>;
  listShipments(params?: ListShipmentsParams): Promise<Shipment[]>;
  getShipment(shipmentId: string): Promise<Shipment>;
  getShipmentStatus(
    shipmentId: string,
    options?: ShipmentStatusOptions,
    control?: TiveReadControl,
  ): Promise<ShipmentStatus>;
  getShipmentTrackerData(shipmentId: string, params?: TrackerDataParams): Promise<TrackerDataPoint[]>;
  getShipmentAlerts(shipmentId: string, params?: TimeRange, control?: TiveReadControl): Promise<TiveAlert[]>;
  listDevices(): Promise<Device[]>;
  getDevice(deviceId: string): Promise<Device>;
  getDeviceStatus(deviceId: string): Promise<DeviceStatus>;
  getDeviceAlerts(deviceId: string, params: DeviceAlertsParams): Promise<TiveAlert[]>;
  updateAlertStatus(shipmentId: string, alertId: string, status: AlertResolutionStatus): Promise<void>;
}
