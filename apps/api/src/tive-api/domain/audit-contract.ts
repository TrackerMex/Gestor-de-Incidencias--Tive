export type Row = Record<string, unknown>;
export interface AuditData {
  presets: Row[];
  details: Map<string, Row>;
  complete: boolean;
  devices: Row[];
  shipments: Row[];
  deviceAlerts: Row[];
  shipmentAlerts: Row[];
}
export interface ReadResult {
  rows: Row[];
  errors: string[];
  requests: number;
  retryAt?: number;
}
export interface AuditReader {
  read(path: string, account?: string, endMs?: number, valid?: () => Promise<boolean>): Promise<ReadResult>;
}
