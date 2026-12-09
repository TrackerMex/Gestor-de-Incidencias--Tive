import type { SpeechAdapter, VoiceInfo, VoicePlay } from './audio-engine.ts';
import { selectVoice, type CompatVoice } from './voice-select.ts';

/**
 * Locución por Web Speech API (R4, R9): voz `es-MX` preferida, otra `es` si
 * falta, y nulo para degradar a sonido con aviso visual. `lang` del
 * enunciado sigue a la voz seleccionada.
 */
export function createWebSpeech(): SpeechAdapter & {
  supported(): boolean;
  listVoices(): VoiceInfo[];
  setPreferredVoice(uri: string | null): void;
} {
  let voices: CompatVoice[] = [];
  let preferredUri: string | null = null;
  const synth = (): SpeechSynthesis | null => {
    try {
      return typeof window.speechSynthesis === 'object' ? window.speechSynthesis : null;
    } catch {
      return null;
    }
  };
  const read = (): CompatVoice[] => {
    const active = synth();
    if (active === null) return [];
    try {
      return active.getVoices().map((voice) => ({ name: voice.name, lang: voice.lang, uri: voice.voiceURI }));
    } catch {
      return [];
    }
  };
  return {
    supported: () => synth() !== null,
    refreshVoices: () => {
      voices = read();
    },
    listVoices: () => read().map((voice) => ({ name: voice.name, lang: voice.lang, uri: voice.uri })),
    setPreferredVoice: (uri: string | null) => {
      preferredUri = uri;
    },
    pickVoice: (): VoiceInfo | null => {
      if (voices.length === 0) voices = read();
      if (preferredUri !== null) {
        const kept = voices.find((voice) => voice.uri === preferredUri);
        if (kept !== undefined) return { name: kept.name, lang: kept.lang };
      }
      return selectVoice(voices);
    },
    speak: (text: string, lang: string): VoicePlay => {
      const active = synth();
      let cancel!: () => void;
      const finished = new Promise<'ended' | 'error'>((resolve) => {
        cancel = () => {
          try {
            active?.cancel();
          } catch {
            // Sin síntesis disponible.
          }
          resolve('error');
        };
        try {
          if (active === null) {
            resolve('error');
            return;
          }
          const utterance = new SpeechSynthesisUtterance(text);
          utterance.lang = lang;
          utterance.onend = () => resolve('ended');
          utterance.onerror = () => resolve('error');
          active.cancel();
          active.speak(utterance);
        } catch {
          resolve('error');
        }
      });
      return { finished, cancel: () => cancel() };
    },
  };
}
