import type { AudioMode } from './audio-modes.ts';
import { modeAllows } from './audio-modes.ts';
import { DEFAULT_SOUND, type SoundPattern } from './sound-patterns.ts';
import type { IncidentArrival } from './types.ts';

export type AudioChannel = 'sound' | 'voice';
export type ChannelResult = 'ended' | 'error' | 'cancelled';
export type CycleOutcome = 'ended' | 'error' | 'timeout' | 'cancelled' | 'blocked' | 'dropped';

export interface AnnounceRequest {
  readonly arrival: IncidentArrival;
  readonly text: string;
  readonly voiceText: string;
  /** Patrón de sonido por familia (R8); por defecto el genérico. */
  readonly sound?: SoundPattern;
}

export interface ChannelStart {
  readonly channel: AudioChannel;
  readonly result: ChannelResult | null;
}

interface MutableChannel {
  channel: AudioChannel;
  result: ChannelResult | null;
}

export interface BeepResult {
  readonly status: 'ended' | 'failed';
  readonly autoplay: boolean;
}

export interface BeepPlay {
  readonly finished: Promise<BeepResult>;
  cancel(): void;
}

/** Pitido breve local; el rechazo `autoplay` indica bloqueo del navegador. Patrón R8 opcional. */
export interface BeepAdapter {
  play(pattern?: SoundPattern): BeepPlay;
}

export interface VoiceInfo {
  readonly name: string;
  readonly lang: string;
}

export interface VoicePlay {
  readonly finished: Promise<'ended' | 'error'>;
  cancel(): void;
}

/** Locución por Web Speech API con catálogo de voces actualizable. */
export interface SpeechAdapter {
  refreshVoices(): void;
  pickVoice(): VoiceInfo | null;
  speak(text: string, lang: string): VoicePlay;
}

export interface EngineClock {
  sleep(ms: number): Promise<void>;
}

export interface EngineEvents {
  onStarted?(req: AnnounceRequest, channels: AudioChannel[]): void;
  onEnded?(req: AnnounceRequest, outcome: CycleOutcome, channels: ChannelStart[]): void;
  /** Sin voz compatible: suena el pitido y la UI muestra el aviso visual. */
  onNoVoice?(req: AnnounceRequest): void;
}

/** Perro guardián de ciclo sin fin confirmado (R8): 20 s. */
export const CYCLE_WATCHDOG_MS = 20_000;

/**
 * Cola FIFO de avisos con un solo ciclo activo (R6–R9). Sin gesto explícito
 * todo se suprime; el bloqueo de autoplay exige reactivar; el silencio
 * cancela el turno y vacía la cola. Sin solapamientos ni reemisiones tardías.
 */
export class AudioEngine {
  private readonly beep: BeepAdapter | null;
  private readonly speech: SpeechAdapter | null;
  private readonly clock: EngineClock;
  private readonly mode: () => AudioMode;
  private readonly events: EngineEvents;
  private readonly queue: AnnounceRequest[] = [];
  private active: { req: AnnounceRequest; generation: number } | null = null;
  private generation = 0;
  private enabled = false;
  private blocked = false;
  private beepPlay: BeepPlay | null = null;
  private voicePlay: VoicePlay | null = null;

  constructor(
    deps: { beep: BeepAdapter | null; speech: SpeechAdapter | null; clock: EngineClock; mode: () => AudioMode },
    events: EngineEvents = {},
  ) {
    this.beep = deps.beep;
    this.speech = deps.speech;
    this.clock = deps.clock;
    this.mode = deps.mode;
    this.events = events;
  }

  /** Gesto explícito (R7): habilita sin reproducir nada y levanta el bloqueo. */
  enable(): void {
    this.enabled = true;
    this.blocked = false;
  }

  isEnabled(): boolean {
    return this.enabled;
  }

  isBlocked(): boolean {
    return this.blocked;
  }

  /** Reproducción en curso o encolada (R7: la prueba espera turno libre). */
  isBusy(): boolean {
    return this.active !== null || this.queue.length > 0;
  }

  refreshVoices(): void {
    this.speech?.refreshVoices();
  }

  enqueue(req: AnnounceRequest): 'queued' | 'suppressed' {
    if (!this.enabled || this.blocked) return 'suppressed';
    this.queue.push(req);
    void this.pump();
    return 'queued';
  }

  /** Silencio (R6): cancela el turno, vacía la cola e invalida callbacks tardíos. */
  clear(): void {
    this.queue.length = 0;
    const active = this.active;
    this.active = null;
    this.generation += 1;
    this.beepPlay?.cancel();
    this.voicePlay?.cancel();
    this.beepPlay = null;
    this.voicePlay = null;
    if (active !== null) {
      this.events.onEnded?.(active.req, 'cancelled', []);
    }
  }

  private pump(): void {
    if (this.active !== null || this.queue.length === 0 || !this.enabled || this.blocked) return;
    const req = this.queue.shift();
    if (req === undefined) return;
    if (!modeAllows(this.mode(), req.arrival.severity)) {
      this.events.onEnded?.(req, 'dropped', []);
      void this.pump();
      return;
    }
    const generation = ++this.generation;
    this.active = { req, generation };
    void this.runCycle(req, generation);
  }

  private finish(req: AnnounceRequest, generation: number, outcome: CycleOutcome, channels: ChannelStart[]): void {
    if (this.active?.generation !== generation) return;
    this.active = null;
    this.beepPlay = null;
    this.voicePlay = null;
    const closed = channels.map((c) => (c.result === null ? { ...c, result: 'cancelled' as ChannelResult } : c));
    this.events.onEnded?.(req, outcome, closed);
    void this.pump();
  }

  private async runCycle(req: AnnounceRequest, generation: number): Promise<void> {
    const channels: MutableChannel[] = [];
    const stale = (): boolean => this.active?.generation !== generation;
    const begin = (channel: AudioChannel): void => {
      channels.push({ channel, result: null });
      this.events.onStarted?.(req, [channel]);
    };

    if (this.beep !== null) {
      let play: BeepPlay;
      try {
        play = this.beep.play(req.sound ?? DEFAULT_SOUND);
      } catch {
        play = { finished: Promise.resolve({ status: 'failed', autoplay: false }), cancel: () => {} };
      }
      if (stale()) return;
      this.beepPlay = play;
      begin('sound');
      const result = await play.finished;
      this.beepPlay = null;
      if (stale()) return;
      if (result.status === 'failed' && result.autoplay) {
        this.blocked = true;
        this.finish(req, generation, 'blocked', channels);
        return;
      }
      if (result.status === 'failed') {
        const entry = channels.find((c) => c.channel === 'sound');
        if (entry !== undefined) entry.result = 'error';
      }
    }

    const voice = this.speech?.pickVoice() ?? null;
    let voicePlay: VoicePlay | null = null;
    if (voice !== null && this.speech !== null) {
      try {
        voicePlay = this.speech.speak(req.voiceText, voice.lang);
      } catch {
        voicePlay = null;
      }
      if (stale()) return;
      if (voicePlay !== null) {
        begin('voice');
        this.voicePlay = voicePlay;
      }
    }
    if (!channels.some((c) => c.channel === 'voice')) {
      this.events.onNoVoice?.(req);
    }

    const settlements: Array<Promise<{ channel: AudioChannel; result: ChannelResult }>> = [];
    if (this.beepPlay !== null) {
      const play = this.beepPlay;
      settlements.push(
        play.finished.then((result) => ({
          channel: 'sound' as AudioChannel,
          result: result.status === 'ended' ? ('ended' as ChannelResult) : ('error' as ChannelResult),
        })),
      );
    }
    if (voicePlay !== null) {
      settlements.push(
        voicePlay.finished.then((result) => ({
          channel: 'voice' as AudioChannel,
          result: result === 'ended' ? ('ended' as ChannelResult) : ('error' as ChannelResult),
        })),
      );
    }
    const done = Promise.all(settlements).then((results) => ({ kind: 'done', results }) as const);
    const expired = this.clock.sleep(CYCLE_WATCHDOG_MS).then(() => ({ kind: 'timeout' }) as const);
    const winner = await Promise.race([done, expired]);
    if (stale()) return;
    if (winner.kind === 'timeout') {
      this.beepPlay?.cancel();
      this.voicePlay?.cancel();
      this.finish(req, generation, 'timeout', channels);
      return;
    }
    for (const settled of winner.results) {
      const entry = channels.find((c) => c.channel === settled.channel);
      if (entry !== undefined) entry.result = settled.result;
    }
    this.finish(req, generation, winner.results.some((r) => r.result === 'error') ? 'error' : 'ended', channels);
  }
}
