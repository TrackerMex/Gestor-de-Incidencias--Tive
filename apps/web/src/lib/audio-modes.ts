import type { AlertSeverity } from './types.ts';

/** Modalidades del selector de voz (pregunta 1: inicial «Todas»). */
export type AudioMode = 'all' | 'critical-relevant' | 'critical' | 'muted';

export const DEFAULT_AUDIO_MODE: AudioMode = 'all';

export const AUDIO_MODE_STORAGE_KEY = 'tive-audio-mode';

const VALID_MODES: readonly AudioMode[] = ['all', 'critical-relevant', 'critical', 'muted'];

/** Valida la preferencia guardada; lo inválido o ausente vuelve a «Todas». */
export function parseAudioMode(raw: unknown): AudioMode {
  if (typeof raw !== 'string') return DEFAULT_AUDIO_MODE;
  const normalized = raw.trim();
  return (VALID_MODES as readonly string[]).includes(normalized) ? (normalized as AudioMode) : DEFAULT_AUDIO_MODE;
}

/** Elegibilidad por severidad: «Todas» incluye también `ordinaria`. */
export function modeAllows(mode: AudioMode, severity: AlertSeverity | null): boolean {
  if (severity === null) return false;
  switch (mode) {
    case 'all':
      return true;
    case 'critical-relevant':
      return severity === 'critica' || severity === 'relevante';
    case 'critical':
      return severity === 'critica';
    case 'muted':
      return false;
  }
}
