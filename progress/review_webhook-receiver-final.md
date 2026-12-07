# review: webhook-receiver (revisión final)
Fecha: 2026-12-07
Veredicto: APROBADO

Revisión de `981b5bd` en `TIV-3-webhook-receiver`, limitada a los dos puntos pendientes del informe anterior.

## C3 — Configuración del respaldo

- [x] Con `TIVE_WEBHOOK_SECRET` configurado, `loadConfig` lanza `ConfigError` si `INGESTION_SPOOL_DIR` falta, está vacía o contiene solo espacios. El mensaje identifica la variable y omite el valor del secreto. Se eliminó la ruta implícita bajo `tmpdir()`. El test de arranque confirma que el proceso sale con error al recibir esa configuración. [Config](../apps/api/src/config/config.ts) · [Prueba de arranque](../apps/api/src/main.boot.test.ts)
- [x] Comprobé rojo y verde sobre la misma aserción sin cambiar de rama. Al cargar en memoria `config.ts` de `7f210ed^`, la aserción falló porque la ausencia de directorio no lanzaba `ConfigError`. Sobre `981b5bd` pasó para directorio ausente, vacío y en blanco. También comprobé que una ruta explícita se conserva. Los casos dedicados de la suite pasaron. [Pruebas de configuración](../apps/api/src/config/config.test.ts)
- [x] Sin secreto ni directorio, `loadConfig` permite arrancar y deja el directorio sin valor. La prueba del proceso confirma `503` en el webhook deshabilitado. Comparé la configuración ajena a la ingesta con la versión anterior. `DATABASE_URL`, `PORT` y `HEALTH_DB_TIMEOUT_MS` conservan sus valores y contrato. El módulo de salud y su montaje carecen de cambios en este tramo. Pasan los casos `200`, `503` y timeout de `GET /health`. [Composición](../apps/api/src/main.ts) · [Pruebas de salud](../apps/api/src/app.test.ts)
- [x] `.env.example` y `docs/conventions.md` documentan la obligatoriedad condicional y que el directorio debe estar en un volumen privado y persistente. El despliegue provee ese volumen. [Ejemplo de entorno](../.env.example) · [Convenciones](../docs/conventions.md#variables-de-entorno)

## C4 — Historial TDD

- [x] Aceptado por el leader con el mismo criterio de #1 y #2. No reevaluado en esta revisión acotada.

## Output de ./init.sh

Ejecución independiente sin argumentos, exit 0. Extracto:

```
✅ STATUS.md sincronizado con feature_list.json
⚠️  BUILD_CMD vacío en init.config.sh — se salta build
Unit API:          79/79, fail 0, skipped 0
Unit raíz:         24/24, fail 0, skipped 0
Integración API:   52/52, fail 0, skipped 0
Integración raíz:   4/4,  fail 0, skipped 0
✅ Tests pasados (12 s)
⚠️  LINT_CMD vacío en init.config.sh — se salta lint
✅ Typecheck sin errores
✅ Todo verde. Listo para trabajar.
```

El Postgres compartido siguió levantado.
