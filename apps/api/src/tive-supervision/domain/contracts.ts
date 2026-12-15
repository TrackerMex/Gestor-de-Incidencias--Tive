export type Stage = 'origin' | 'transit' | 'destination';
export type Status = 'covered' | 'missing' | 'unknown' | 'denied';
export interface Finding {
  status: Status;
  rules: string[];
  reason: string;
}
export type Evidence = Record<Stage, { battery: Finding; light: Finding }>;
export interface Trigger {
  type: string | null;
  triggerValue: number | null;
  triggerUnit: string | null;
  intervalDelay: number | null;
  intervalDelayUnit: string | null;
  isActiveAtOrigin: boolean | null;
  isActiveInTransit: boolean | null;
  isActiveAtDestination: boolean | null;
  enabled: boolean | null;
}
export interface Settings {
  assignees: number | null;
  notifyWhenActive: boolean | null;
  notifyAllCollaborators: boolean | null;
  triggers: Trigger[];
}
export interface Report {
  presets: { alias: string; name: string; list: Settings; detail: Settings | null }[];
  devices: { device: string; evidence: Evidence }[];
  legs: {
    shipment: string;
    leg: string;
    device: string;
    state: 'active' | 'completed' | 'upcoming' | 'unknown';
    stage: Stage | null;
    direct: Evidence;
    segment: Evidence;
    combined: Evidence;
    priority: boolean;
  }[];
  duplicates: { shipment: string; device: string; type: string; created: string; presets: string[]; count: number }[];
  alerts: { devices: number; shipments: number; insufficient: number; unique: number };
}
export interface Progress {
  phase: 'waiting' | 'inventory' | 'coverage' | 'alerts' | 'finished';
  done: number;
  total: number | null;
}
import type { AuditData } from '@/tive-api/domain/audit-contract.ts';
export interface Input extends AuditData {
  endMs: number;
  // Internal IDs denied when fetching details, never sent to the browser.
  deniedDevices: Set<string>;
  deniedShipments: Set<string>;
  deniedPresets: Set<string>;
}
export interface Account {
  key: string;
  name: string;
}
export interface Result extends Progress {
  key: string;
  status: 'running' | 'complete' | 'partial' | 'denied' | 'error';
  lastSuccess: number | null;
  attempt: number;
  durationMs: number;
  errors: string[];
  more: boolean;
  retryAt: number | null;
  report: Report | null;
}
export interface Run {
  id: string;
  endMs: number;
  running: boolean;
  results: Result[];
}
