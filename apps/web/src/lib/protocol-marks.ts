/**
 * Conciliación de las marcas del protocolo al refrescar la misma incidencia (R5 de #21).
 *
 * La identidad de un paso es su texto exacto y, entre pasos de texto idéntico, su
 * orden de aparición. Un paso que sigue presente conserva su marca; uno nuevo (o
 * cuyo texto cambió) empieza sin marcar; las marcas de los pasos retirados se
 * descartan.
 */

/** Clave de cada paso: `(texto, ordinal entre textos idénticos)`. */
const stepKeys = (steps: readonly string[]): string[] => {
  const seen = new Map<string, number>();
  return steps.map((text) => {
    const ordinal = seen.get(text) ?? 0;
    seen.set(text, ordinal + 1);
    return `${ordinal}\u0000${text}`;
  });
};

/** Devuelve las marcas alineadas con `nextSteps`, a partir de los pasos mostrados y sus marcas actuales. */
export function reconcileProtocolMarks(
  shownSteps: readonly string[],
  marks: readonly boolean[],
  nextSteps: readonly string[],
): boolean[] {
  const marked = new Set<string>();
  stepKeys(shownSteps).forEach((key, i) => {
    if (marks[i] === true) marked.add(key);
  });
  return stepKeys(nextSteps).map((key) => marked.has(key));
}
