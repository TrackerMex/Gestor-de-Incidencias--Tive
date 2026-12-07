# review: webhook-receiver
Fecha: 2026-12-07
Veredicto: RECHAZADO

Rama `TIV-3-webhook-receiver`, revisión independiente de `b6cc9b1` (TIV-3, feature #3).

## Checklist C2 — Estado coherente

- [x] Solo #3 está `in_progress`. Los gates de #1 y #2 pasan, con pruebas e historial de cierre para ambas.
- [x] `progress/current.md` describe la sesión activa de #3. El harness confirma la sincronización de `STATUS.md`.

## Checklist C3 — Arquitectura

- [x] Los contratos de puerto están en `domain/` y carecen de dependencias de HTTP, ORM y filesystem.
- [x] Los casos de uso consumen los puertos de dominio. Hono, criptografía, Drizzle y filesystem quedan en adaptadores. El esquema compartido se usa desde infraestructura y el pool se compone en `main.ts`.
- [x] El pool de ingesta es independiente del de salud. Se comprobó el montaje conjunto y que el módulo de salud carece de cambios. `loadConfig` conserva `DATABASE_URL` como única variable obligatoria, mantiene `PORT` y `HEALTH_DB_TIMEOUT_MS`, y documenta las cuatro variables nuevas en `.env.example` y `docs/conventions.md`. Los tests de salud, configuración y capas pasan.
- [ ] El respaldo en disco incumple el requisito de directorio privado del diseño. Véase la observación 1.

## Checklist C4 — TDD

- [x] Los tests referenciados existen y los grupos nombran todos los R-id, de R1 a R11.
- [ ] El historial no demuestra test primero. Por ejemplo, `13b39a7` incorpora el adaptador Drizzle y el spool. Las pruebas de esos adaptadores aparecen después en `f43fecf` y `f2584fe`. En R1 y R11, cada implementación y sus pruebas se incorporan juntas. El reporte de implementación también deja constancia del desfase de los adaptadores.
- [ ] El test de R8 que se titula «dos solicitudes válidas idénticas» envía dos cuerpos distintos. Véase la observación 4.

## Checklist C5 — Trazabilidad

- [x] Hay 11 filas completas, sin filas pendientes. Contrasté los nombres de test con su archivo y comprobé que cada hash referenciado existe y es ancestro de `HEAD`.
- [x] Los commits de implementación de `main..HEAD` siguen la forma `feat(ingestion): … (R-ids)`.

## Checklist C6 — Spec aprobada

- [x] `requirements.md` indica `status: approved` y aprobación humana del 2026-12-07. `e587395` contiene el gate. No hay cambios de requisitos en `main..HEAD`.

## Checklist C7 — Sin código huérfano

- [x] No aplica. La ingesta añade un módulo y la ruta de salud sigue activa.

## Verificación de requisitos

| Requisito | Evidencia independiente |
| --- | --- |
| R1 | El vector canónico coincide con un cálculo separado en Python y el literal de timestamp, el punto y los bytes originales se pasan al HMAC. Los tests de cuerpo alterado y secreto incorrecto pasan. El criterio de igualdad exacta de Base64 falla para una variante no canónica, observación 2. |
| R2–R3 | Con la app real y un destino de base inaccesible, una solicitud sin firma devolvió `401`, una con digest incorrecto devolvió `401` y con secreto ausente se obtuvo `503`. No se creó el directorio de respaldo por esas solicitudes. Las pruebas de ruta también verifican cero escrituras en ambos puertos y la suite confirma el arranque y la salud. |
| R4 | La prueba HTTP mantiene la escritura pendiente y comprueba que el `200` espera confirmación. La integración Drizzle contra Postgres verifica `receipt_id`, fecha de recepción, origen y contenido JSON con preservación de precisión. |
| R5 | Las pruebas de la ruta rechazan con `400` un cuerpo firmado inválido y comprueban que los puertos de escritura no se llamaron. El lector también cubre UTF-8 inválido y las raíces JSON que no son objetos. |
| R6–R7 | Ejercité `POST /webhooks/tive` con el adaptador primario apuntando a un puerto sin Postgres y el adaptador de archivos real. Devolvió `200` tras publicar un archivo. La suite verifica el plazo primario, el ciclo de recuperación, la conservación del respaldo mientras la base es inaccesible y su reinyección en Postgres accesible con el `received_at` original y `source = 'webhook'`. No detuve el servicio compartido. El respaldo carece de garantías de privacidad, observación 1. |
| R8 | El adaptador aplica `ON CONFLICT (receipt_id) DO NOTHING`. La integración de fila previamente confirmada más respaldo deja exactamente una fila y retira el archivo. El recorrido de dos solicitudes idénticas queda sin la cobertura específica declarada, observación 4. |
| R9 | Con el mismo primario inaccesible y una ruta de respaldo que no admitía escritura, el POST devolvió `500`. La suite verifica el cuerpo fijo. |
| R10 | Las pruebas con marcadores pasan. En los recorridos cubiertos, logs y respuestas omiten payload, firma, secreto y mensajes internos. El log serializa un nombre de campo distinto al requerido, observación 3. |
| R11 | Los tests para 1 048 576 y 1 048 577 bytes y lectura sin `Content-Length` pasan. La ruta devuelve `413` antes de escribir. |

## Observaciones

1. **R6/R7 — El respaldo se crea con permisos que permiten lectura a otros usuarios.** `file-spool.ts:35–36` usa `mkdir` y `open` con modos por defecto. En mi prueba con `umask 002`, el directorio nuevo quedó en `0775` y el archivo con el payload en `0664`. La carpeta padre del ensayo era privada y temporal. En el camino ordinario, `config.ts:56` usa una ruta fija bajo `tmpdir()` cuando se omite el directorio, sin garantizar que sea privada ni persistente. Los tests del spool precrean el directorio con `mkdtemp`, de modo que no verifican los permisos de un directorio que crea el adaptador. El diseño exige un directorio privado en un volumen persistente.
2. **R1/R2 — El verificador acepta una firma que no es igual al Base64 esperado.** `tive-signature.ts:28–40` valida el alfabeto, decodifica y compara los 32 bytes. Probé el vector fijo del test con Base64 canónico y con una representación no canónica que decodifica a los mismos bytes. Ambas devolvieron `true`. R1 exige igualdad con el resultado de `Base64(HMAC-SHA256(...))`. El caso carece de cobertura en los tests de formato inválido.
3. **R10 — El campo de log es `receiptId`, mientras que la lista cerrada de R10 especifica `receipt_id`.** Se observa en `ingestion-logger.ts:12–16`. La prueba de logging usa la misma clave camelCase que el adaptador y por eso pasa.
4. **R8/C4 — La prueba de recepciones idénticas no ejecuta el caso anunciado.** `recover-pending.integration.test.ts:130–155` agrega `EntryTimeEpoch` al segundo cuerpo y recalcula su firma. Demuestra que dos cuerpos diferentes generan dos filas, pero no que se acepten dos solicitudes idénticas con IDs distintos.

## Output de ./init.sh

Primer intento con shell de inicio, exit 1 por Node fuera del PATH. Segundo intento con el PATH de sesión, exit 1 por el lock de pnpm en un filesystem de solo lectura. Se volvió a ejecutar `./init.sh` sin argumentos con permiso para la caché de pnpm y Docker. Exit 0. Extracto:

```
✅ Dependencias instaladas (0 s)
✅ Feature 'webhook-receiver' supera los gates para in_progress
✅ STATUS.md sincronizado con feature_list.json
⚠️  BUILD_CMD vacío en init.config.sh — se salta build
Container gestor-de-incidencias--tive-postgres-1 Running
Container gestor-de-incidencias--tive-postgres-1 Healthy
Unit API:          72/72, fail 0, skipped 0
Unit raíz:         24/24, fail 0, skipped 0
Integración API:   52/52, fail 0, skipped 0
Integración raíz:   4/4,  fail 0, skipped 0
✅ Tests pasados (10 s)
⚠️  LINT_CMD vacío en init.config.sh — se salta lint
✅ Typecheck sin errores
✅ Todo verde. Listo para trabajar.
```

Se mantuvo levantado el Postgres compartido. Cobertura de la prueba: fallos de conexión aislados y recuperación contra la base disponible. La firma de entregas reales de Tive corresponde a #4.
