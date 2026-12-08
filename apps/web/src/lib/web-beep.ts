import type { BeepAdapter, BeepPlay, BeepResult } from './audio-engine.ts';

/**
 * Pitido breve local con Web Audio (R8). El `AudioContext` se reanuda dentro
 * del gesto explícito (R7); si el navegador lo deniega, `play` falla con
 * `autoplay` para que prevalezca la reactivación.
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
      play: (): BeepPlay => {
        const audio = ensure();
        let cancel!: () => void;
        const finished = new Promise<BeepResult>((resolve) => {
          cancel = () => resolve({ status: 'failed', autoplay: false });
          try {
            if (audio === null || audio.state !== 'running') {
              resolve({ status: 'failed', autoplay: true });
              return;
            }
            const oscillator = audio.createOscillator();
            const gain = audio.createGain();
            oscillator.frequency.value = 880;
            gain.gain.setValueAtTime(0.0001, audio.currentTime);
            gain.gain.exponentialRampToValueAtTime(0.5, audio.currentTime + 0.02);
            gain.gain.exponentialRampToValueAtTime(0.0001, audio.currentTime + 0.25);
            oscillator.connect(gain);
            gain.connect(audio.destination);
            const done = (result: BeepResult): void => {
              try {
                oscillator.stop();
              } catch {
                // Ya detenido.
              }
              resolve(result);
            };
            const timer = window.setTimeout(() => done({ status: 'ended', autoplay: false }), 300);
            cancel = () => {
              window.clearTimeout(timer);
              done({ status: 'failed', autoplay: false });
            };
            oscillator.onended = () => {
              window.clearTimeout(timer);
              done({ status: 'ended', autoplay: false });
            };
            oscillator.start();
          } catch {
            resolve({ status: 'failed', autoplay: false });
          }
        });
        return { finished, cancel: () => cancel() };
      },
    },
  };
}
