import { getIncidentArrivals } from './api.ts';
import { ArrivalConsumer, type ArrivalFeed } from './arrivals-consumer.ts';
import { AudioEngine, type AnnounceRequest } from './audio-engine.ts';
import type { VoiceInfo } from './audio-engine.ts';
import { AudioLog, type StoredLogEntry } from './audio-log.ts';
import { decideArrival } from './audio-policy.ts';
import { AUDIO_MODE_STORAGE_KEY, DEFAULT_AUDIO_MODE, parseAudioMode, type AudioMode } from './audio-modes.ts';
import { createWebBeep } from './web-beep.ts';
import { createWebSpeech } from './web-speech.ts';
import { soundPatternFor } from './sound-patterns.ts';
import { decideVoiceTest, VOICE_TEST_PHRASE } from './voice-preview.ts';
import { parseVoiceUri, resolveEffectiveVoice, VOICE_URI_STORAGE_KEY, type CompatVoice } from './voice-select.ts';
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
  /** Voces españolas del navegador para el selector (R6). */
  voices: [] as CompatVoice[],
  /** Identidad elegida (`voiceURI`) o nulo para automática (R6). */
  voiceUri: null as string | null,
  /** Mensaje de la última prueba de voz (R7). */
  voiceTest: null as string | null,
});

const SEVERITY_LABEL: Record<string, string> = {
  critica: 'Crítica',
  relevante: 'Relevante',
  ordinaria: 'Ordinaria',
};

let consumer: ArrivalConsumer | null = null;
let engine: AudioEngine | null = null;
let log: AudioLog | null = null;
let speaker: ReturnType<typeof createWebSpeech> | null = null;
let testPlay: import('./audio-engine.ts').VoicePlay | null = null;
let unlockAudio: (() => Promise<'ready' | 'denied'>) | null = null;
let started = false;
let suspended = false;

/** Suscriptores visuales de altas (R4): independientes del motor de audio. */
const visualListeners = new Set<(arrival: IncidentArrival, gap: boolean) => void>();

export function onVisualArrival(listener: (arrival: IncidentArrival, gap: boolean) => void): () => void {
  visualListeners.add(listener);
  return () => {
    visualListeners.delete(listener);
  };
}

function notifyVisual(arrival: IncidentArrival, gap: boolean): void {
  for (const listener of [...visualListeners]) {
    try {
      listener(arrival, gap);
    } catch {
      // Un visor no tumba el aviso ni a los demás.
    }
  }
}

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
    sound: soundPatternFor(arrival.alertType),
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
      engine.enqueue({
        arrival: found,
        text: decision.announcement.text,
        voiceText: decision.announcement.voiceText,
        sound: soundPatternFor(found.alertType),
      });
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
  try {
    audioUi.voiceUri = parseVoiceUri(window.localStorage.getItem(VOICE_URI_STORAGE_KEY));
  } catch {
    audioUi.voiceUri = null;
  }
  const beep = createWebBeep();
  unlockAudio = beep.unlock;
  const speech = createWebSpeech();
  speaker = speech;
  speech.setPreferredVoice(audioUi.voiceUri);
  refreshVoiceList();
  engine = new AudioEngine(
    {
      beep: beep.adapter,
      speech,
      clock: { sleep: (ms) => new Promise((resolve) => setTimeout(resolve, ms)) },
      mode: () => audioUi.mode,
    },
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
    window.speechSynthesis?.addEventListener('voiceschanged', () => {
      engine?.refreshVoices();
      refreshVoiceList();
    });
  } catch {
    // Sin eventos de voces: se relee en cada ciclo.
  }
}

/** Voces españolas disponibles para el selector (R6). */
export function spanishVoices(): CompatVoice[] {
  return (speaker?.listVoices() ?? []).filter((voice) => voice.lang.toLowerCase().startsWith('es'));
}

function refreshVoiceList(): void {
  audioUi.voices = (speaker?.listVoices() ?? []).filter((voice) => voice.lang.toLowerCase().startsWith('es'));
}

/** Voz efectiva con la guardada o la automática (R6). */
export function effectiveVoice(): CompatVoice | null {
  return resolveEffectiveVoice(audioUi.voiceUri, speaker?.listVoices() ?? []);
}

/** Elección de voz del navegador (R6): persiste y se aplica a las nuevas locuciones. */
export function setVoiceUri(uri: string | null): void {
  audioUi.voiceUri = uri;
  audioUi.voiceTest = null;
  try {
    if (uri === null) window.localStorage.removeItem(VOICE_URI_STORAGE_KEY);
    else window.localStorage.setItem(VOICE_URI_STORAGE_KEY, uri);
  } catch {
    // Sin almacenamiento la elección sigue operando la visita.
  }
  speaker?.setPreferredVoice(uri);
}

/** Prueba manual de voz (R7): gesto explícito, frase fija, sin bitácora ni pitido. */
export function testVoice(): void {
  const decision = decideVoiceTest({
    mode: audioUi.mode,
    audioOn: audioUi.audioOn,
    supported: speaker?.supported() ?? false,
    voice: effectiveVoice(),
    busy: testPlay !== null || (engine?.isBusy() ?? false),
  });
  if (decision.kind === 'note') {
    audioUi.voiceTest = decision.message;
    return;
  }
  audioUi.voiceTest = null;
  testPlay?.cancel();
  const play = speaker?.speak(decision.text, decision.lang) ?? null;
  testPlay = play;
  if (play === null) {
    audioUi.voiceTest = 'Voz no disponible para la prueba.';
    return;
  }
  void play.finished.then(() => {
    if (testPlay === play) testPlay = null;
  });
}

function cancelTestVoice(): void {
  testPlay?.cancel();
  testPlay = null;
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
    onNew: (arrival, gap) => {
      if (consumer !== current) return;
      notifyVisual(arrival, gap);
      handleNew(arrival, gap);
    },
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
    cancelTestVoice();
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
  if (mode === 'muted') {
    cancelTestVoice();
    engine?.clear();
  }
}

export function dismissAudioNotice(): void {
  audioUi.notice = null;
}
