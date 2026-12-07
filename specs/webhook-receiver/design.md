---
feature: "webhook-receiver"
status: draft
tags: [harness, spec]
---

# Diseño — [[webhook-receiver]]

> Contrato en [[requirements]]. Capas en [[../../docs/architecture|architecture]].

## Decisiones técnicas

- **Autenticación en el borde (R1–R3, R5, R11).** La ruta Hono devuelve `503` antes de leer el cuerpo si falta el secreto. Con ingesta habilitada, limita la lectura a 1 MiB y devuelve `413` al excederlo, aun si la petición carece de `Content-Length`. Entrega los bytes originales al verificador HMAC local. Valida formato y longitud del digest antes de compararlo en tiempo constante. Después de autenticar, valida UTF-8 y exige un objeto JSON en la raíz. Conserva el texto original para la persistencia. [[../../docs/tive/webhook#Firma `x-tive-signature`|Firma de Tive]]
- **Persistencia primero (R4, R6, R8, R9).** El borde toma `received_at` al recibir la solicitud. Antes de escribir, la API asigna un `receipt_id` con `crypto.randomUUID()` y lo reutiliza durante todo el ciclo de esa recepción. El caso de uso usa un puerto primario que escribe en `tive_events_raw` con `INSERT … ON CONFLICT (receipt_id) DO NOTHING`. El adaptador parametriza el JSON original para evitar redondear números al reserializar y escribe explícitamente `received_at` y `source = 'webhook'`. El plazo incluye la espera de conexión y la consulta. Ante un fallo o resultado incierto, el respaldo usa la misma clave y hora. La respuesta `200` espera la confirmación del destino correspondiente.
- **Respaldo local durable (R6–R8).** Un archivo por recepción en `INGESTION_SPOOL_DIR`, directorio privado fuera del repo en un volumen persistente. El formato interno conserva `receipt_id`, `received_at` y el cuerpo original. Escribe en un temporal del mismo directorio, sincroniza el contenido, cierra el archivo, publica con renombrado atómico y sincroniza el directorio antes de confirmar. El recuperador solo lee archivos publicados.
- **Reinyección (R7–R8).** La raíz de composición inicia un ciclo al arrancar la ingesta y programa el siguiente después de `INGESTION_RECOVERY_INTERVAL_MS` (por defecto `5000`) desde el fin del anterior. El recuperador usa el mismo puerto primario, reescribe los metadatos originales y retira el respaldo solo tras confirmar la fila o que ya existe por `receipt_id`. La restricción única de #2 permite repetir el intento tras una interrupción. Ante un respaldo ilegible o un rechazo permanente, conserva la entrada para revisión, registra la categoría y continúa el ciclo con las demás.
- **Configuración compartida (R3, R6–R7).** `loadConfig` mantiene `DATABASE_URL` como única variable obligatoria. `Config` tiene una sección opcional de ingesta con `TIVE_WEBHOOK_SECRET`, `INGESTION_SPOOL_DIR`, `INGESTION_DB_TIMEOUT_MS` (por defecto `2000`) e `INGESTION_RECOVERY_INTERVAL_MS` (por defecto `5000`). La ausencia del secreto deja operativa la API y activa R3. Incluir las cuatro variables en `CONFIG_ENV_VARS`, `.env.example` y la tabla de variables de [[../../docs/conventions|conventions]] al implementar. #5 carga su configuración mediante `loadTiveConfig(env)` en el mismo `config.ts`. El leader secuencia los merges de esos archivos.
- **Composición y conexiones (R3, R6–R7).** `createApp(deps)` monta la ruta de ingesta junto a salud. `main.ts` crea un pool propio para la ingesta y lo pasa a la factoría Drizzle de `apps/api/src/db/client.ts` de #2. Configura `connectionTimeoutMillis` y `statement_timeout` según `INGESTION_DB_TIMEOUT_MS`. El intento completo tiene un único plazo que cubre conexión y consulta. El adaptador en `ingestion/infrastructure/` usa `apps/api/src/db/schema.ts`. La infraestructura compartida de `src/db/` solo se importa desde adaptadores o la raíz de composición. En el shutdown se deja de programar recuperación, se espera el ciclo activo y se cierra el pool de ingesta junto con los recursos de salud.
- **Respuestas y registro (R2–R6, R9–R11).** La ruta traduce resultados a `200`, `400`, `401`, `413`, `503` o `500` con cuerpos vacíos o mensajes fijos. La lista cerrada de campos en logs es `receipt_id` si existe, categoría de resultado controlada y código HTTP si corresponde.

## Archivos afectados

| Ubicación prevista | Responsabilidad |
| --- | --- |
| `apps/api/src/ingestion/domain/` | Tipo de recepción y contratos de los puertos de persistencia primaria, respaldo y registro. Identificación interna de una entrega. |
| `apps/api/src/ingestion/application/` | Casos de uso de guardar una recepción y recuperar pendientes. Dependen solo de los contratos internos. |
| `apps/api/src/ingestion/infrastructure/` | Ruta Hono, verificación criptográfica, adaptador Postgres/Drizzle sobre el esquema de #2, respaldo de filesystem, programación del recuperador y adaptador de registro. |
| `apps/api/src/app.ts` y `apps/api/src/main.ts` | Montaje de rutas y composición explícita. Cierre de recursos junto al cierre que ya existe para salud. |
| `apps/api/src/config/config.ts`, `.env.example` y `docs/conventions.md` | Configuración de ingesta validada y documentada al implementar. |
| Tests `*.test.ts` y `*.integration.test.ts` junto a los componentes afectados | `node:test`, pruebas HTTP con `createApp(...).request()`, adaptadores falsos para fallos deterministas e integración con la tabla de #2 y disco real. Conservar la cobertura de `GET /health` y aplicar la comprobación existente de dependencias de capas al módulo nuevo. |

## Alternativas descartadas

- Verificar un objeto JSON reserializado altera la entrada al HMAC si cambian espacios, orden de claves o representación de valores. [Referencia Tive — Firma](../../docs/tive/webhook.md#firma-x-tive-signature)
- Validar cada entrega mediante la API remota introduce una dependencia de red antes de confirmar la recepción. El verificador local se puede ejecutar con la clave configurada. [Referencia Tive — Firma](../../docs/tive/webhook.md#firma-x-tive-signature) · [Referencia Tive — Autenticación](../../docs/tive/api.md#autenticación-y-cuenta)
- Confirmar y después persistir en segundo plano deja una ventana de pérdida si se interrumpe el proceso. Una cola en memoria también pierde entregas ante un reinicio.
- Usar la firma, un hash del cuerpo o `Alert.AlertId` para identificar recepciones mezclaría reenvíos o fases de una alerta con la idempotencia de escritura local. [Referencia Tive — Flujos y suscripción](../../docs/tive/webhook.md#flujos-y-suscripción) · [Referencia Tive — Entrega](../../docs/tive/webhook.md#entrega-orden-y-reintentos)
