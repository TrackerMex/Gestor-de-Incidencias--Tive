import type { SeverityOverrideReader } from '@/alert-catalog/domain/alert-catalog-ports.ts';
import { ALERT_SEVERITIES, type AlertSeverity } from '@/alert-catalog/domain/alert-catalog-types.ts';

/**
 * Lee una eventual severidad de `alerts.raw` sin depender de #4 (R4): acepta
 * `severity` o `customSeverity` como string y la normaliza a minúsculas.
 * Cuando #4 confirme el campo y el casing de Tive, se ajusta aquí sin tocar
 * los casos de uso. Sin campo o valor mapeable devuelve null.
 */
export class RawCustomFieldSeverityReader implements SeverityOverrideReader {
  readSeverity(raw: unknown): AlertSeverity | null {
    if (typeof raw !== 'object' || raw === null) return null;
    const record = raw as Record<string, unknown>;
    for (const key of ['severity', 'customSeverity', 'custom_severity']) {
      const value = record[key];
      if (typeof value !== 'string') continue;
      const normalized = value.trim().toLowerCase();
      if ((ALERT_SEVERITIES as readonly string[]).includes(normalized)) {
        return normalized as AlertSeverity;
      }
    }
    return null;
  }
}
