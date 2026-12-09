import type { BeepAdapter, BeepPlay, BeepResult } from './audio-engine.ts';
import { DEFAULT_SOUND, type SoundPattern } from './sound-patterns.ts';

/**
 * Patrones locales por familia (R8): secuencias breves de tonos Web Audio a
 * volumen comparable. Sin archivos ni red; los nodos se liberan al terminar
 * o cancelar. El `AudioContext` se reanuda dentro del gesto explícito (R7);
 * si el navegador lo deniega, `play` falla con `autoplay` para que prevalezca
 * la reactivación.
 */
export function createWebBeep(): { unlock(): Promise<'ready' | 'denied'>; adapter: BeepAdapter } {
  let context: AudioContext | null = null;

  const ensure = (): AudioContext | null => {
    try {
      if (context === null) {
        const Ctor = window.AudioContext;
        if (typeof Ctor !== 'function') return null;
        context = new Ctor();
      }
      return context;
    } catch {
      return null;
    }
  };

  return {
    unlock: async () => {
      const audio = ensure();
      if (audio === null) return 'denied';
      try {
        if (audio.state === 'suspended') await audio.resume();
      } catch {
        return 'denied';
      }
      return audio.state === 'running' ? 'ready' : 'denied';
    },
    adapter: {
      play: (pattern: SoundPattern = DEFAULT_SOUND): BeepPlay => {
        const audio = ensure();
        let cancel!: () => void;
        const finished = new Promise<BeepResult>((resolve) => {
          const live: Array<{ stop: () => void }> = [];
          const pending: number[] = [];
          let settled = false;
          const stopAll = (): void => {
            for (const timer of pending) window.clearTimeout(timer);
            pending.length = 0;
            for (const node of live.splice(0)) {
              try {
                node.stop();
              } catch {
                // Ya detenido.
              }
            }
          };
          const done = (result: BeepResult): void => {
            if (settled) return;
            settled = true;
            stopAll();
            resolve(result);
          };
          cancel = () => done({ status: 'failed', autoplay: false });
          try {
            if (audio === null || audio.state !== 'running') {
              resolve({ status: 'failed', autoplay: true });
              return;
            }
            const steps = pattern.steps.length === 0 ? DEFAULT_SOUND.steps : pattern.steps;
            const gain = audio.createGain();
            gain.gain.setValueAtTime(0.0001, audio.currentTime);
            gain.gain.exponentialRampToValueAtTime(0.5, audio.currentTime + 0.02);
            gain.connect(audio.destination);
            const lastAt = steps.reduce((at, step) => at + step.ms + (step.gapMs ?? 0), 0);
            let at = 0;
            for (const step of steps) {
              const startAt = at;
              at += step.ms + (step.gapMs ?? 0);
              pending.push(
                window.setTimeout(() => {
                  const oscillator = audio.createOscillator();
                  live.push(oscillator);
                  oscillator.frequency.value = step.freq;
                  oscillator.connect(gain);
                  oscillator.start();
                  pending.push(
                    window.setTimeout(() => {
                      try {
                        oscillator.stop();
                      } catch {
                        // Ya detenido.
                      }
                    }, step.ms),
                  );
                }, startAt),
              );
            }
            gain.gain.setValueAtTime(0.5, audio.currentTime + lastAt / 1000);
            gain.gain.exponentialRampToValueAtTime(0.0001, audio.currentTime + (lastAt + 50) / 1000);
            pending.push(window.setTimeout(() => done({ status: 'ended', autoplay: false }), lastAt + 60));
          } catch {
            done({ status: 'failed', autoplay: false });
          }
        });
        return { finished, cancel: () => cancel() };
      },
    },
  };
}
