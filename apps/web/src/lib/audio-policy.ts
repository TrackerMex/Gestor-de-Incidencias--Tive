import type { AudioMode } from './audio-modes.ts';
import { modeAllows } from './audio-modes.ts';
import { composeAnnouncement, type Announcement } from './announcement.ts';
import type { IncidentArrival } from './types.ts';

export type PolicyNote = 'recovered' | 'gap' | 'no-severity';

export type PolicyDecision =
  | { readonly kind: 'announce'; readonly announcement: Announcement }
  | { readonly kind: 'silent-info'; readonly note: PolicyNote }
  | { readonly kind: 'retry' }
  | { readonly kind: 'drop' };

/**
 * Política de aviso por alta (R5, R13, R14): la simulación confirmada se
 * descarta; el modo y la severidad filtran en silencio; sin severidad pide
 * reintentar la lectura; el origen `api` y los huecos van a bitácora
 * informativa sin audio; el resto compone el anuncio.
 */
export function decideArrival(arrival: IncidentArrival, mode: AudioMode, gap: boolean): PolicyDecision {
  if (arrival.simulation) return { kind: 'drop' };
  if (arrival.severity === null) return { kind: 'retry' };
  if (!modeAllows(mode, arrival.severity)) return { kind: 'drop' };
  if (arrival.origin === 'api') return { kind: 'silent-info', note: 'recovered' };
  if (gap) return { kind: 'silent-info', note: 'gap' };
  const announcement = composeAnnouncement({
    severity: arrival.severity,
    alertTypeLabel: arrival.alertTypeLabel,
    deviceId: arrival.deviceId,
  });
  if (announcement === null) return { kind: 'retry' };
  return { kind: 'announce', announcement };
}
