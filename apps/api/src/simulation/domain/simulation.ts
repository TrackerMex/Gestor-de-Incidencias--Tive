/**
 * Regla única de simulación (pregunta 7 vinculante de #13).
 * Vive en este solo módulo: la crean #13 y la reutilizan #8, #14 y #15.
 * Hasta que #4 confirme el campo real, una alerta es simulación solo si
 * `raw.IsSimulation === true`; en cualquier otro caso cuenta como real.
 */

/** Salida del clasificador: confirmada, real confirmada o indeterminada. */
export type SimulationClass = 'simulation' | 'real' | 'undetermined';

/** Clasifica un `raw` de alerta sin inventar marcas del proveedor. */
export function classifySimulation(raw: unknown): SimulationClass {
  if (typeof raw !== 'object' || raw === null || Array.isArray(raw)) return 'undetermined';
  const flag = (raw as Record<string, unknown>)['IsSimulation'];
  if (flag === true) return 'simulation';
  if (flag === false) return 'real';
  return 'undetermined';
}

/**
 * Puerta de conteo, lista y audio: solo la simulación confirmada se aparta;
 * lo falso, ausente o indeterminado cuenta como real.
 */
export function isSimulatedRaw(raw: unknown): boolean {
  return classifySimulation(raw) === 'simulation';
}

/**
 * Expresión SQL equivalente a `isSimulatedRaw` sobre una expresión jsonb
 * (columna o parámetro ya convertido). Compara jsonb exacto con `true`:
 * ni el texto `'true'`, ni `1`, ni objetos anidados cuentan como simulación.
 * La clave ausente produce `NULL` en `->`, así que se fusiona con `false`.
 * Solo recibe identificadores internos, nunca entrada del usuario.
 */
export function simulationSqlPredicate(jsonbExpression: string): string {
  return `(COALESCE(${jsonbExpression} -> 'IsSimulation', 'false'::jsonb) = 'true'::jsonb)`;
}
