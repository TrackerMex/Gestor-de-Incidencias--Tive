# review: webhook-receiver (correcciones)
Fecha: 2026-12-07
Veredicto: RECHAZADO

Revisión independiente de `d1fc9c1` en `TIV-3-webhook-receiver). Los cuatro casos concretos de la revisión anterior pasan. Quedan pendientes la garantía de persistencia del respaldo cuando se usa el valor predeterminado y el criterio de historial de C4.

## Checklist C2 — Estado coherente

- [x] Solo #3 está `in_progress`. `progress/current.md` describe la sesión activa. El harness valida las dos features cerradas y la sincronización de `STATUS.md`.

## Checklist C3 — Arquitectura

- [x] Dominio y aplicación conservan la dependencia hacia adentro. Hono, Drizzle, criptografía y disco siguen en adaptadores. La suite de arquitectura pasa.
- [x] El módulo de salud no cambió y sus pruebas pasan. La sección de ingesta conserva `DATABASE_URL` como única variable obligatoria para arrancar.
- [ ] El diseño y la decisión 7 exigen que el respaldo resida en un volumen persistente. `apps/api/src/config/config.ts:55–61` conserva una ruta bajo `tmpdir()` como valor operativo si falta `INGESTION_SPOOL_DIR`. Su nuevo comentario la describe como un valor de desarrollo que carece de garantía de persistencia. Con secreto configurado y ruta omitida, el receptor todavía puede devolver `200` tras escribir allí. El acuse depende entonces de que el entorno conserve ese directorio.

## Checklist C4 — TDD

- [x] Los tests referenciados nombran R1–R11. El test de solicitudes idénticas de R8 ahora cubre el caso real.
- [ ] Persiste el hallazgo histórico. `13b39a7` contiene los adaptadores que se prueban por primera vez en `f43fecf` y `f2584fe`. Las correcciones de permisos, firma y logging incluyen pruebas e implementación en sus respectivos commits. El reporte afirma que el rojo se ejecutó localmente, pero el historial no muestra el orden test rojo → implementación → verde que pide C4. R8 es una corrección de cobertura sobre un comportamiento existente, como reconoce el reporte.

## Checklist C5 — Trazabilidad

- [x] Las 11 filas están completas. Contrasté los nombres de test con sus archivos y verifiqué que todos los hashes registrados existen y son ancestros de `HEAD`. Las correcciones usan `fix(ingestion)` con sus R-id, conforme a las convenciones.

## Checklist C6 — Spec aprobada

- [x] `requirements.md` conserva `status: approved` y la casilla humana de 2026-12-07. La rama de implementación carece de cambios a ese archivo frente a `main`.

## Checklist C7 — Sin código huérfano

- [x] No aplica. El cambio conserva los módulos y las rutas existentes.

## Comprobación de los cuatro cambios

| Corrección | Evidencia independiente |
| --- | --- |
| R6/R7. Permisos del spool | Con `umask 002`, llamé al adaptador sobre un directorio inexistente y sobre otro preexistente con `0775`. Ambos terminaron en `0700`; el archivo publicado quedó en `0600` en los dos casos. Verifiqué también que `INGESTION_SPOOL_DIR` explícito prevalece y que omitirlo conserva el valor temporal, con la limitación registrada en C3. |
| R1/R2. Base64 y comparación | El vector canónico volvió a dar `true` y la variante no canónica de los mismos bytes dio `false`. `tive-signature.ts` comprueba la recodificación canónica del digest presentado y usa `timingSafeEqual` para comparar los 32 bytes con el digest HMAC calculado. |
| R10. Clave literal de registro | Ejecuté el logger de stdout y obtuve `{"receipt_id":"review-probe","category":"stored","httpStatus":200}`. La suite confirma la lista cerrada y la ausencia de datos sensibles en las salidas probadas. |
| R8. Entregas idénticas | `recover-pending.integration.test.ts` reutiliza las mismas variables `body` y `headers` para ambos POST, exige dos `200`, dos filas para el marcador de prueba y dos `receipt_id` distintos. La prueba pasó contra Postgres. También pasó la reinyección idempotente del mismo `receipt_id`. |

## Output de ./init.sh

Ejecución independiente sin argumentos sobre `d1fc9c1`, con exit 0. Extracto:

```
✅ STATUS.md sincronizado con feature_list.json
⚠️  BUILD_CMD vacío en init.config.sh — se salta build
Container gestor-de-incidencias--tive-postgres-1 Running
Container gestor-de-incidencias--tive-postgres-1 Healthy
Unit API:          76/76, fail 0, skipped 0
Unit raíz:         24/24, fail 0, skipped 0
Integración API:   52/52, fail 0, skipped 0
Integración raíz:   4/4,  fail 0, skipped 0
✅ Tests pasados (13 s)
⚠️  LINT_CMD vacío en init.config.sh — se salta lint
✅ Typecheck sin errores
✅ Todo verde. Listo para trabajar.
```

El Postgres compartido siguió levantado.
