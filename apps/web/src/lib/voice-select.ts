/** Voz compatible para locución (nombre y etiqueta BCP 47 del navegador). */
export interface CompatVoice {
  readonly name: string;
  readonly lang: string;
  /** Identificador estable del navegador (`voiceURI`), si se conoce. */
  readonly uri?: string;
}

/**
 * Selección de voz (R9): prefiere `es-MX` sin distinguir mayúsculas, luego
 * otra variante de español; sin español devuelve nulo para degradar a
 * sonido con aviso visual.
 */
export function selectVoice(voices: readonly CompatVoice[]): CompatVoice | null {
  const normalized = voices.map((voice) => ({ voice, lang: voice.lang.toLowerCase() }));
  return (
    normalized.find((entry) => entry.lang === 'es-mx')?.voice ??
    normalized.find((entry) => entry.lang.startsWith('es'))?.voice ??
    null
  );
}

/** Clave de la voz elegida en el almacenamiento local (R6). */
export const VOICE_URI_STORAGE_KEY = 'tive-voice-uri';

/** Identidad guardada válida: cadena no vacía o nulo (automática). */
export function parseVoiceUri(raw: unknown): string | null {
  if (typeof raw !== 'string') return null;
  return raw.trim() === '' ? null : raw.trim();
}

/**
 * Voz efectiva (R6): la guardada si sigue disponible; si desapareció o no
 * hay guardada, la automática (`es-MX`, luego otra `es`).
 */
export function resolveEffectiveVoice(
  storedUri: string | null,
  voices: readonly CompatVoice[],
): CompatVoice | null {
  if (storedUri !== null) {
    const kept = voices.find((voice) => voice.uri === storedUri);
    if (kept !== undefined) return kept;
  }
  return selectVoice(voices);
}
