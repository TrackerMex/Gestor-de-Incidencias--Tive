/**
 * Severidad de #12 como expresión SQL (pregunta 6 vinculante de #14; la
 * reutiliza #15). Equivale a `ResolveAlertCatalogEntry` + lector de campo
 * personalizado + defecto `relevante`: la severidad válida del `raw` manda,
 * si no la fila de `alert_catalog` y si no el defecto; `alertType` nulo da
 * nulo. Solo recibe identificadores o expresiones internas, nunca entrada.
 *
 * @param alertTypeExpr expresión SQL de texto con el tipo de alerta
 * @param rawJsonbExpr  expresión SQL jsonb con el `raw` de la alerta
 */
export function severitySqlPredicate(alertTypeExpr: string, rawJsonbExpr: string): string {
  const overrideOf = (key: string): string =>
    `(CASE WHEN lower(trim(both from ((${rawJsonbExpr}) ->> '${key}'))) IN ('critica', 'relevante', 'ordinaria') THEN lower(trim(both from ((${rawJsonbExpr}) ->> '${key}'))) END)`;
  return (
    `(CASE WHEN (${alertTypeExpr}) IS NULL THEN NULL ELSE COALESCE(` +
    `${overrideOf('severity')}, ${overrideOf('customSeverity')}, ${overrideOf('custom_severity')}, ` +
    `(SELECT ac.severity FROM alert_catalog AS ac WHERE ac.alert_type = (${alertTypeExpr})), 'relevante') END)`
  );
}
