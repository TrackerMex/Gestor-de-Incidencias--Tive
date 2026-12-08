/** Voz compatible para locución (nombre y etiqueta BCP 47 del navegador). */
export interface CompatVoice {
  readonly name: string;
  readonly lang: string;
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
