import type { AudioMode } from './audio-modes.ts';

/** Frase fija de la prueba manual de voz (R7). */
export const VOICE_TEST_PHRASE = 'Prueba de voz del tablero.';

export interface VoiceTestInput {
  readonly mode: AudioMode;
  readonly audioOn: boolean;
  readonly supported: boolean;
  readonly voice: { readonly name: string; readonly lang: string } | null;
  readonly busy: boolean;
}

export type VoiceTestDecision =
  | { readonly kind: 'speak'; readonly text: string; readonly lang: string }
  | { readonly kind: 'note'; readonly message: string };

/**
 * Prueba de voz (R7): solo como gesto explícito y con reproducción libre.
 * No genera aviso, pitido ni bitácora; cualquier bloqueo se informa.
 */
export function decideVoiceTest(input: VoiceTestInput): VoiceTestDecision {
  if (input.mode === 'muted' || !input.audioOn) {
    return { kind: 'note', message: 'Activa el audio para probar la voz.' };
  }
  if (!input.supported || input.voice === null) {
    return { kind: 'note', message: 'Voz no disponible para la prueba.' };
  }
  if (input.busy) {
    return { kind: 'note', message: 'Reproducción en curso, inténtalo de nuevo.' };
  }
  return { kind: 'speak', text: VOICE_TEST_PHRASE, lang: input.voice.lang };
}
