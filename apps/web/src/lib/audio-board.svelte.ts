import { getIncidentArrivals } from './api.ts';
import { ArrivalConsumer, type ArrivalFeed } from './arrivals-consumer.ts';
import { AudioEngine, type AnnounceRequest } from './audio-engine.ts';
import { AudioLog, type StoredLogEntry } from './audio-log.ts';
import { decideArrival } from './audio-policy.ts';
import { AUDIO_MODE_STORAGE_KEY, DEFAULT_AUDIO_MODE, parseAudioMode, type AudioMode } from './audio-modes.ts';
import { createWebBeep } from './web-beep.ts';
import { createWebSpeech } from './web-speech.ts';
import type { IncidentArrival } from './types.ts';

export interface BoardNotice {
  readonly incidentId: string;
  readonly severity: string;
  readonly alertTypeLabel: string | null;
  readonly deviceId: string;
  readonly degraded: string | null;
}

/** Estado visible del tablero de avisos (público, R1). */
export const audioUi = $state({
  mode: DEFAULT_AUDIO_MODE as AudioMode,
  audioOn: false,
  blocked: false,
  denied: false,
  feedError: false,
  notice: null as BoardNotice | null,
  logOpen: false,
  log: [] as StoredLogEntry[],
});

const SEVERITY_LABEL: Record<string, string> = {
  critica: 'Crítica',
  relevante: 'Relevante',
  ordinaria: 'Ordinaria',
};

let consumer: ArrivalConsumer | null = null;
let engine: AudioEngine | null = null;
let log: AudioLog | null = null;
let unlockAudio: (() => Promise<'ready' | 'denied'>) | null = null;
let started = false;
let suspended = false;

const refreshLog = (): void => {
  audioUi.log = log?.list() ?? [];
};

const severityText = (severity: string | null): string =>
  severity === null ? '' : (SEVERITY_LABEL[severity] ?? severity);

function handleNew(arrival: IncidentArrival, gap: boolean): void {
  if (suspended) return;
  const decision = decideArrival(arrival, audioUi.mode, gap);
  if (decision.kind === 'drop') return;
  if (decision.kind === 'retry') {
    void refetchOnce(arrival);
    return;
  }
  if (decision.kind === 'silent-info') {
    log?.addInfo(
      {
        incidentId: arrival.incidentId,
        severity: arrival.severity,
        alertTypeLabel: arrival.alertTypeLabel,
        deviceId: arrival.deviceId,
      },
      decision.note,
    );
    refreshLog();
    return;
  }
  if (engine === null || !engine.isEnabled()) return;
  const req: AnnounceRequest = {
    arrival,
    text: decision.announcement.text,
    voiceText: decision.announcement.voiceText,
  };
  engine.enqueue(req);
}

async function refetchOnce(arrival: IncidentArrival): Promise<void> {
  const active = consumer;
  try {
    const page = await getIncidentArrivals(active?.getCursor() ?? null);
    if (suspended || active !== consumer) return;
    const found = page.items.find((item) => item.incidentId === arrival.incidentId);
    if (found === undefined) return;
    const decision = decideArrival(found, audioUi.mode, false);
    if (decision.kind === 'announce' && engine !== null && engine.isEnabled()) {
      engine.enqueue({ arrival: found, text: decision.announcement.text, voiceText: decision.announcement.voiceText });
    } else if (decision.kind === 'silent-info') {
      log?.addInfo(
        {
          incidentId: found.incidentId,
          severity: found.severity,
          alertTypeLabel: found.alertTypeLabel,
          deviceId: found.deviceId,
        },
        decision.note,
      );
      refreshLog();
    }
  } catch {
    // La vista en vivo sigue; el cursor ya avanzó y no se repite.
  }
}

/** Cablea el tablero de avisos una vez por documento (R1, R3). */
export function initAudioBoard(): void {
  if (started || typeof window === 'undefined') return;
  started = true;
  try {
    audioUi.mode = parseAudioMode(window.localStorage.getItem(AUDIO_MODE_STORAGE_KEY));
  } catch {
    audioUi.mode = DEFAULT_AUDIO_MODE;
  }
  log = new AudioLog(window.sessionStorage);
  refreshLog();
  const beep = createWebBeep();
  unlockAudio = beep.unlock;
  const speech = createWebSpeech();
  engine = new AudioEngine(
    { beep: beep.adapter, speech, clock: { sleep: (ms) => new Promise((resolve) => setTimeout(resolve, ms)) }, mode: () => audioUi.mode },
    {
      onStarted: (req, channels) => {
        log?.beginAviso({
          incidentId: req.arrival.incidentId,
          severity: req.arrival.severity,
          alertTypeLabel: req.arrival.alertTypeLabel,
          deviceId: req.arrival.deviceId,
        });
        audioUi.notice = {
          incidentId: req.arrival.incidentId,
          severity: severityText(req.arrival.severity),
          alertTypeLabel: req.arrival.alertTypeLabel,
          deviceId: req.arrival.deviceId,
          degraded: channels.includes('voice') ? null : 'Voz no disponible',
        };
        refreshLog();
      },
      onEnded: (req, outcome, channels) => {
        log?.finishAviso(
          req.arrival.incidentId,
          outcome,
          channels.map((c) => ({ channel: c.channel, result: c.result })),
        );
        audioUi.blocked = engine?.isBlocked() ?? false;
        refreshLog();
      },
      onNoVoice: (req) => {
        if (audioUi.notice?.incidentId === req.arrival.incidentId) {
          audioUi.notice = { ...audioUi.notice, degraded: 'Voz no disponible' };
        }
      },
    },
  );
  if (!suspended) consumer = createConsumer();
  try {
    window.speechSynthesis?.addEventListener('voiceschanged', () => engine?.refreshVoices());
  } catch {
    // Sin eventos de voces: se relee en cada ciclo.
  }
}

function createConsumer(): ArrivalConsumer {
  const feed: ArrivalFeed = {
    fetchBaseline: async () => (await getIncidentArrivals(null)).nextCursor,
    fetchPage: async (after: string) => {
      const page = await getIncidentArrivals(after);
      return { items: page.items, nextCursor: page.nextCursor, hasMore: page.hasMore };
    },
  };
  const current = new ArrivalConsumer(feed, {
    onNew: (arrival, gap) => { if (consumer === current) handleNew(arrival, gap); },
    onError: () => {
      if (consumer === current) audioUi.feedError = true;
    },
  });
  return current;
}

/** El muro descarta su intervalo de altas sin alterar el modo ni el gesto guardado. */
export function setAudioSuspended(value: boolean): void {
  if (suspended === value) return;
  suspended = value;
  if (suspended) {
    consumer = null;
    engine?.clear();
    audioUi.notice = null;
  } else if (started) {
    audioUi.feedError = false;
    consumer = createConsumer();
    void consumer.ready();
  }
}

/** Señales del SSE de #11: `ready` fija la base, `reconnect` delimita el hueco, `invalidate` lee páginas. */
export function audioSignal(kind: 'ready' | 'reconnect' | 'invalidate'): void {
  if (kind === 'ready') void consumer?.ready();
  else if (kind === 'reconnect') void consumer?.reconnect();
  else void consumer?.invalidate();
}

/** Gesto explícito «Activar audio» (R7): reanuda dentro del manejador. */
export async function enableAudioBoard(): Promise<void> {
  const unlocked = (await unlockAudio?.()) ?? 'denied';
  audioUi.denied = unlocked === 'denied';
  if (unlocked === 'denied') return;
  engine?.enable();
  audioUi.audioOn = true;
  audioUi.blocked = false;
}

/** Cambio de modalidad (R5, R6): persiste y silencia con cancelación. */
export function setAudioMode(mode: AudioMode): void {
  audioUi.mode = mode;
  try {
    window.localStorage.setItem(AUDIO_MODE_STORAGE_KEY, mode);
  } catch {
    // Sin almacenamiento el selector sigue operando la visita.
  }
  if (mode === 'muted') engine?.clear();
}

export function dismissAudioNotice(): void {
  audioUi.notice = null;
}
