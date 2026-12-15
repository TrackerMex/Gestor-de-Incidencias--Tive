import { alertLabel } from './alert-label.ts';
import type { AlertSeverity } from './types.ts';

export interface AnnouncementInput {
  readonly severity: AlertSeverity | null;
  readonly alertTypeLabel: string | null;
  readonly deviceId: string;
}

export interface Announcement {
  readonly text: string;
  readonly voiceText: string;
}

const SEVERITY_VOICE: Record<AlertSeverity, string> = {
  critica: 'Crítica',
  relevante: 'Relevante',
  ordinaria: 'Ordinaria',
};

/**
 * Contenido del aviso (R4): severidad y etiqueta vienen del resolvedor de
 * #12; el tipo ausente usa «Tipo no disponible». Sin severidad no se inventa
 * valor: devuelve nulo para reintentar la lectura antes de clasificar.
 */
export function composeAnnouncement(input: AnnouncementInput): Announcement | null {
  if (input.severity === null) return null;
  const severity = SEVERITY_VOICE[input.severity] ?? null;
  if (severity === null) return null;
  const type = input.alertTypeLabel ? alertLabel(input.alertTypeLabel) : 'Tipo no disponible';
  const text = `Nueva incidencia ${severity}. ${type}. Dispositivo ${input.deviceId}.`;
  return { text, voiceText: text };
}
