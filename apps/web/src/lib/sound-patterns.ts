/** Patrones de sonido por familia de alerta (R8): secuencias de tonos locales. */

export interface ToneStep {
  /** Frecuencia en Hz. */
  readonly freq: number;
  /** Duración en ms. */
  readonly ms: number;
  /** Silencio posterior en ms (0 si se omite). */
  readonly gapMs?: number;
}

export interface SoundPattern {
  readonly name: string;
  readonly steps: readonly ToneStep[];
}

export type SoundFamily =
  | 'light'
  | 'temperature'
  | 'shock'
  | 'humidity'
  | 'shipment-stopped'
  | 'shipment-arrive-depart'
  | 'battery'
  | 'default';

const PATTERNS: Record<SoundFamily, SoundPattern> = {
  temperature: {
    name: 'temperature',
    steps: [
      { freq: 660, ms: 120, gapMs: 40 },
      { freq: 880, ms: 160 },
    ],
  },
  shock: {
    name: 'shock',
    steps: [
      { freq: 180, ms: 80, gapMs: 40 },
      { freq: 180, ms: 80, gapMs: 40 },
      { freq: 180, ms: 140 },
    ],
  },
  light: { name: 'light', steps: [{ freq: 1320, ms: 200 }] },
  humidity: {
    name: 'humidity',
    steps: [
      { freq: 440, ms: 160, gapMs: 60 },
      { freq: 520, ms: 200 },
    ],
  },
  'shipment-stopped': {
    name: 'shipment-stopped',
    steps: [
      { freq: 520, ms: 140, gapMs: 40 },
      { freq: 330, ms: 220 },
    ],
  },
  'shipment-arrive-depart': {
    name: 'shipment-arrive-depart',
    steps: [
      { freq: 700, ms: 100, gapMs: 40 },
      { freq: 900, ms: 100, gapMs: 40 },
      { freq: 700, ms: 140 },
    ],
  },
  battery: {
    name: 'battery',
    steps: [
      { freq: 240, ms: 120, gapMs: 60 },
      { freq: 240, ms: 160 },
    ],
  },
  default: { name: 'default', steps: [{ freq: 600, ms: 180 }] },
};

export const DEFAULT_SOUND: SoundPattern = PATTERNS.default;

/** Alias documentados u observados (minúsculas): el resto usa el defecto. */
const FAMILY_BY_TYPE: Readonly<Record<string, SoundFamily>> = {
  light: 'light',
  temperature: 'temperature',
  temp_high: 'temperature',
  temp: 'temperature',
  shock: 'shock',
  humidity: 'humidity',
  geofence: 'shipment-arrive-depart',
  stop: 'shipment-stopped',
  battery: 'battery',
};

/**
 * Familia por tipo normalizado de alerta (R8). No usa la etiqueta traducida:
 * normaliza el código estable y los alias conocidos; lo demás es `default`.
 */
export function soundFamilyFor(alertType: string | null): SoundFamily {
  if (alertType === null) return 'default';
  return FAMILY_BY_TYPE[alertType.trim().toLowerCase()] ?? 'default';
}

export function soundPatternFor(alertType: string | null): SoundPattern {
  return PATTERNS[soundFamilyFor(alertType)];
}
