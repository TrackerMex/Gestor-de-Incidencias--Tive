/** Prefijos que Excel interpretaría como fórmula (pregunta 1 vinculante de #14). */
const FORMULA_START = new Set(['=', '+', '-', '@', '\t', '\r', '\n']);

/**
 * Neutraliza una celda de texto anteponiendo `'` si empieza (tras espacios)
 * por un prefijo de fórmula. Los valores no textuales se devuelven intactos.
 */
export function sanitizeSpreadsheetCell(value: unknown): unknown {
  if (typeof value !== 'string' || value === '') return value;
  const trimmed = value.trimStart();
  if (trimmed === '') return value;
  return FORMULA_START.has(trimmed[0] as string) ? `'${value}` : value;
}
