# Cross-check de specs #2 data-model · #3 webhook-receiver · #5 tive-api-client

> Revisión de solo lectura para preparar la aprobación humana (2026-12-07).
> Fuentes: `.worktrees/spec-*/specs/<feature>/`, `feature_list.json` (#2–#7),
> `docs/tive/{webhook,api}.md`, `docs/{architecture,conventions,specs}.md`,
> `apps/api/src/{config/config.ts,config/config.test.ts,architecture.test.ts,main.ts}`.
> Abreviaturas: DM = #2, WR = #3, AC = #5.

---

## 1. Contradicciones entre specs

### C1 — Identificador de recepción en `tive_events_raw` (DM ↔ WR) · **BLOQUEA**
- WR R8 y Q6: *"Acordar un ID de recepción único generado por la API … Usar la restricción única de #2 para detectar escrituras ya confirmadas."* Diseño: *"Si se interrumpe entre confirmar y retirar, la restricción única de #2 permite repetir el intento."*
- DM R4: *"`id` bigserial clave primaria, `received_at` … `payload` jsonb NOT NULL"*. No hay ninguna columna que genere la API ni otra unicidad.
- Efecto: con `bigserial` la base asigna el id, así que la reinyección de WR (R7/R8) no puede ser idempotente. Un commit incierto seguido de una reinyección duplica la fila.
- **Resolución:** añadir a DM R4 `receipt_id uuid NOT NULL UNIQUE`, sin valor por defecto en la base porque lo genera la API (`crypto.randomUUID()`). Se mantiene `id bigserial` como PK interna para el orden de la cola. WR escribe con `INSERT … ON CONFLICT (receipt_id) DO NOTHING`. DM debe añadir un test de doble inserción con el mismo `receipt_id`.

### C2 — `received_at` en la reinyección (DM ↔ WR)
- DM R4: `received_at` timestamptz con defecto `now()`.
- WR diseño: el archivo de respaldo guarda *"ID y cuerpo original"*, sin hora.
- Efecto: una fila reinyectada recibiría la hora de reinyección, que puede llegar minutos u horas tarde. Eso distorsiona el orden FIFO de #6 y la métrica de #7/#8.
- **Resolución:** WR guarda `received_at` en el respaldo y lo escribe explícitamente en las dos rutas. DM mantiene el defecto `now()` solo como respaldo.

### C3 — `source` en `tive_events_raw` (DM ↔ WR ↔ #7)
- DM R4: *"`source` texto (`webhook` o `api`, ver #7)"*. No indica nulabilidad, defecto ni CHECK.
- WR no menciona `source`. #7 hace upsert con `source=api` en readings y alerts, pero la descripción no dice que escriba en `tive_events_raw`.
- **Resolución:** en DM, `source text NOT NULL DEFAULT 'webhook' CHECK (source IN ('webhook','api'))`. WR escribe `'webhook'`. Que #7 use o no la cola cruda se decide en #7.

### C4 — Justificación del reencolado `error → pending` (DM ↔ WR)
- DM R4: *"el reencolado `error → pending` (necesario para la reinyección de #3)"*.
- WR R7: la reinyección mueve archivos de disco a Postgres y no toca el `status` de las filas.
- **Resolución:** cambiar la redacción de DM para atribuir el reencolado a #6 (reintentos del worker). El esquema no cambia.

### C5 — Unicidad de alertas (DM ↔ feature_list ↔ #6/#7)
- `feature_list.json` #2: *"alertas únicas por alert_id"*. #6: *"alertas por AlertId+IsClosed"*.
- DM R7 y Q1 eligen (`alert_id`, `is_closed`), con justificación en `docs/tive/webhook.md` § Flujos.
- WR Q4 y AC Q1 dejan abierta la equivalencia entre el `AlertId` del webhook y el de REST. La guía REST describe `reasons` (`Created`, `Latest`, `Closed`) y no un booleano `IsClosed` (`docs/tive/api.md` § Consultar alertas). Para que #7 escriba en `alerts` necesita derivar `is_closed`, que es NOT NULL.
- **Resolución:** aprobar (`alert_id`, `is_closed`). Corregir el criterio de `feature_list.json` #2 para que no contradiga la spec. Añadir en DM una nota: *"#7 deriva `is_closed` de `reasons` contiene `Closed`; si no puede, añade columnas por migración"*. No bloquea.

### C6 — Idempotencia de incidencias (DM ↔ #6)
- #6: *"Procesar el mismo evento dos veces no duplica nada"* y *"Una alerta nueva abre incidencia"*.
- DM R8: `incidents.alert_id` es texto sin unicidad ni índice. Tampoco se indica la nulabilidad de `device_id`, `shipment_id` ni `alert_id`.
- **Resolución:** en DM, crear un índice único parcial `incidents(alert_id) WHERE alert_id IS NOT NULL` (una incidencia por alerta) y fijar la nulabilidad: `alert_id` y `shipment_id` anulables y `device_id` NOT NULL. Si se prefiere, se aplaza a una migración de #6 dejándolo anotado. Con la resolución propuesta no bloquea.

### C7 — Variables de entorno y `config.ts` (WR ↔ AC ↔ DM)
- DM R13: *"sin exigir ninguna variable de entorno nueva"*.
- WR diseño: *"La configuración se lee desde `config.ts` … Documentar en `.env.example` … cualquier variable nueva que se adopte"*. No da nombres para el secreto, el directorio, el plazo ni el intervalo (Q7).
- AC R1: `TIVE_CLIENT_ID`, `TIVE_CLIENT_SECRET`, `TIVE_ACCOUNT_ID`, `TIVE_API_BASE_URL`, `TIVE_API_TIMEOUT_MS` y `TIVE_TOKEN_REFRESH_MARGIN_S`. AC Q4 propone usar `loadTiveConfig(env)` aparte, sin tocar `loadConfig`.
- Restricción real del código: `config.test.ts` extrae con la regex `env\.([A-Z_]+)` **todas** las variables que lee `config.ts` y exige que coincidan con `CONFIG_ENV_VARS` y que tengan valor en `.env.example`. WR y AC tocan los mismos tres archivos (`config.ts`, `.env.example` y la tabla de `docs/conventions.md`), lo que provocará conflicto de merge si se implementan en paralelo.
- **Resolución (patrón único):**
  1. `loadConfig` sigue exigiendo solo `DATABASE_URL`. La ingesta va como sección opcional de `Config`: un secreto ausente no impide arrancar y activa el `503` de WR R3.
  2. Tive REST va en `loadTiveConfig(env)` dentro del mismo `config.ts`. Sus variables entran en `CONFIG_ENV_VARS`.
  3. Nombres fijados ahora en WR: `TIVE_WEBHOOK_SECRET` (distinto de `TIVE_CLIENT_SECRET`), `INGESTION_SPOOL_DIR`, `INGESTION_DB_TIMEOUT_MS` (defecto 2000) e `INGESTION_RECOVERY_INTERVAL_MS` (defecto 5000).
  4. DM R13 queda tal cual: DM no introduce variables.
  5. El leader secuencia los merges de `config.ts` (WR antes que AC, o al revés), no en paralelo.

### C8 — Ubicación del esquema y del cliente Drizzle (DM ↔ WR ↔ feature_list)
- `feature_list.json` #2 `files_affected`: `apps/api/src/*/infrastructure/`.
- DM R14 y diseño: `apps/api/src/db/schema.ts` y `client.ts` (*"p. ej."* en R14).
- WR diseño: *"adaptador Postgres/Drizzle sobre el esquema de #2"* en `ingestion/infrastructure/`. Esa ruta importaría `../../db/schema.ts`, cosa que `architecture.test.ts` permite.
- **Resolución:** fijar `apps/api/src/db/` en R14 (quitar el "p. ej."), actualizar `files_affected` y añadir `db/` al árbol de `docs/architecture.md` como infraestructura compartida (solo `infrastructure/` y la raíz de composición pueden importarlo).

### C9 — Pools de conexión (DM ↔ WR ↔ #1)
- `PostgresDatabaseHealthProbe` (#1) crea su propio `Pool`. DM añade `client.ts` como factoría sobre `Pool`. WR exige un plazo de 2 s que incluya *"la espera de conexión y la consulta"*.
- Ninguna spec dice quién crea el pool de la ingesta ni con qué `connectionTimeoutMillis` y `statement_timeout`.
- **Resolución:** el `client.ts` de DM recibe un `Pool` o unas opciones. `main.ts` crea un pool para la ingesta con los timeouts de WR, y WR lo cierra en el shutdown. No bloquea.

### C10 — Instancia compartida del cliente Tive (AC ↔ #7/#10)
- AC R3 y R7: un solo token y un limitador por endpoint y cuenta, pero solo dentro del proceso. Tive cuenta el límite de 100/min por cuenta y endpoint, **compartido entre credenciales** (`docs/tive/api.md` § Rate limits).
- **Resolución:** en el diseño de AC, `main.ts` crea **una sola** instancia de `TiveApiClient` y la inyecta en #7 y #10. Hay que documentar que con varias réplicas el límite no se garantiza. No bloquea.

---

## 2. Contradicciones con `docs/tive/` o con la arquitectura

| # | Spec | Hallazgo | Resolución |
|---|---|---|---|
| D1 | DM R6 ↔ api.md § Fechas | La unicidad (`device_id`, `entry_time`) usa ms de `EntryTimeEpoch`. Según api.md, un ejemplo REST con fecha numérica *"de diez dígitos corresponde a segundos"* y las fechas pueden venir sin zona. Si REST da precisión de segundos, la misma medición entrará dos veces (`source=webhook` y `source=api`) en #7. | Mantener ms. Añadir a DM Q4 o Q5: *"#4/#7 confirman la precisión REST; si es de segundos, #7 normaliza antes del upsert o se ajusta la clave por migración"*. No bloquea. |
| D2 | WR R3 ↔ feature_list #3/#4 | El criterio *"Firma inválida o ausente (con secreto configurado) → 401"* da a entender que sin secreto se acepta. WR elige `503`. Además #4 exige *"Run Test … devuelve 200"*, y no se sabe si el Run Test de Tive firma. | Aceptar `503` (más seguro) si #4 configura `secretKey` antes del Run Test. Añadir la duda al plan de #4. |
| D3 | WR ↔ webhook.md § Firma | `secretKey` es **por webhook**. Si #4 crea varios webhooks (uno por flujo), habrá varios secretos, y WR supone uno. | Por defecto, un solo webhook con los tres indicadores (`applyToAll*`) y un secreto. La rotación queda fuera de alcance. |
| D4 | AC R9 ↔ api.md § Envíos | `ShipmentIds` es *"array … IDs separados por coma"*. AC no fija la serialización (coma o parámetro repetido). `States` está igual. | Fijar en R9: `ShipmentIds` con comas. `States` con parámetros repetidos hasta que #4 lo confirme. |
| D5 | AC R2 ↔ api.md § Autenticación | La referencia incluye `revoke_existing_tokens`. AC no lo menciona. Enviarlo a `true` invalidaría los tokens de otras réplicas o entornos. | R2: no enviar `revoke_existing_tokens`, o enviarlo a `false`. |
| D6 | AC R7 ↔ api.md § Rate limits | `Retry-After` en segundos. AC no pone tope de espera ni contempla el formato HTTP-date. | Parseo tolerante (segundos o fecha HTTP) con un tope configurable. Va en Q5. |
| D7 | DM R14 / AC R12 ↔ architecture.md | `architecture.md` solo describe módulos con domain/application/infrastructure. `src/db/` (DM) y `tive-api/` sin `application/` (AC) son variantes que el documento no recoge. | Actualizar `architecture.md` (ver C8). En AC basta una nota: *"sin casos de uso; el puerto lo consumen #7 y #10"*. |
| D8 | WR (formato) ↔ docs/specs.md y docs/obsidian.md | WR usa enlaces Markdown `[..](../../docs/..)` y `**R1** —`. El resto del harness usa wikilinks y `**R1**:`. El gate (`scripts/validate-feature-gates`) solo mira la casilla, así que no rompe nada. | Cosmético: homogeneizar con wikilinks al aprobar. No bloquea. |

Sin contradicciones en: el algoritmo HMAC de WR R1 (coincide con webhook.md § Firma), el `5xx` → un reintento de WR R9, el token, la paginación y los códigos de AC, y la tolerancia a campos desconocidos y null (DM R5, WR R4 y AC R9).

---

## 3. Calidad EARS

| Spec · R | Problema | Cambio propuesto |
|---|---|---|
| DM R9 | No define la PK de `users`, pero R8 tiene una FK hacia ella. Q2 propone uuid, sin requisito que lo recoja. | Añadir *"`id` uuid PK con defecto `gen_random_uuid()`"*. |
| DM R8 | No fija la nulabilidad de `device_id`, `shipment_id`, `alert_id`, `kind` ni `occurred_at`. Tampoco la unicidad (C6). | Fijar NOT NULL o anulable por columna y añadir el índice único parcial. |
| DM R4 | `source` sin nulabilidad ni CHECK, y sin `receipt_id` (C1, C3). | Ver C1 y C3. |
| DM R6/R7 | *"`ON CONFLICT DO NOTHING` (o `DO UPDATE`)"*: el resultado esperado del test es ambiguo. | Precisar: *"un segundo INSERT con la misma clave y `ON CONFLICT DO NOTHING` deja 1 fila y devuelve 0 filas afectadas"*. |
| DM R11 | Índice GIN en `payload` sin consumidor, con coste en el camino de escritura de WR (que debe responder pronto). | Quitarlo y que lo añada quien lo necesite. Si se mantiene, justificar el consumidor. |
| DM R14 · AC R12 | *"Verificable con `architecture.test.ts`"*: ese test ya pasa sin el módulo, así que no hay fase roja posible en TDD. Además DM R14 dice *"p. ej."*. AC tasks R12 menciona `application/`, que AC no tiene. | Reformular como restricción con un test de presencia propio (como hace #1 con `health`). Fijar la ruta. Quitar `application` de AC tasks. |
| WR R1 | *"SHALL verificar localmente"* no es observable: el efecto se ve en R2 y R4. | *"THE SYSTEM SHALL considerar válida la entrega si y solo si `v1` = Base64(HMAC-SHA256(secret, t + '.' + rawBody))"*. Es verificable con un vector fijo, como ya dice tasks. |
| WR R6/R7 | *"plazo configurado"* y *"cada ciclo de recuperación"* sin valor en el requisito. Solo Q7 da 2 s y 5 s. | Citar las variables de C7 y sus defectos en el requisito. Los tests usan reloj inyectado. |
| WR R4/R5 | No queda claro si se acepta un JSON válido que no es un objeto (`[]`, `"x"`). Tampoco hay límite de tamaño del cuerpo. | Aceptar solo objetos JSON, y responder `400` en otro caso. Límite por defecto de 1 MiB → `413`, sin escribir nada, revisable con #4 (ver Q-tabla 9). |
| WR R10 | *"excepciones de infraestructura sin filtrar"* es vago. | Usar una lista cerrada de campos permitidos en el log (`receipt_id`, categoría, código HTTP). Tasks ya prueba con marcadores. |
| AC R7 | *"endpoint lógico"* es ambiguo: no queda claro si es la plantilla de ruta o la ruta concreta con su id. *"máximo de reintentos configurado"* no tiene valor. | Clave = método + plantilla de ruta (`GET /Shipments/{id}/trackerData`) + cuenta. 3 reintentos (Q5) indicados en el requisito. |
| AC R4 | No define qué pasa si `POST /authenticate` responde `401` (credenciales malas). | *"IF `/authenticate` responde 401, THEN `TiveAuthError` sin reintento"*. |
| AC R6 | El requisito dice *"si difiere en esquema"*. El diseño reescribe *"protocol + host"*. | Unificar en el requisito: reescribir el origen completo al de `baseUrl`, para no enviar nunca el Bearer a otro host. |
| AC R9 | Agrupa unas 10 operaciones. *"tolerando propiedades omitidas"* no fija ningún contrato. | Aceptable si tasks R9 tiene un test por operación. Añadir *"un campo extra o null no lanza error y el campo conocido se expone como `undefined` o `null`"*. |
| AC R1 | Dice *"únicamente desde `process.env`"*, pero la firma es `loadTiveConfig(env)`. | *"únicamente desde el objeto de entorno que recibe (en producción, `process.env`)"*. |

---

## 4. Preguntas abiertas consolidadas

| # | Spec(s) | Pregunta | Propuesta por defecto | ¿Bloquea ahora? |
|---|---|---|---|---|
| 1 | DM↔WR (DM R4, WR Q6) | ¿Qué columna identifica una recepción para reinyectar sin duplicar? | `receipt_id uuid NOT NULL UNIQUE` generado por la API, con `ON CONFLICT DO NOTHING` (C1) | **sí** (hay que incorporarlo a DM R4 antes de aprobar DM y WR) |
| 2 | WR Q1, D2 | ¿Se aceptan solicitudes sin firma cuando no hay secreto? | No: `503` (R3). Secreto de prueba en local | no |
| 3 | WR Q7, AC Q4, DM R13 | Nombres de variables y carga en `config.ts` | Patrón de C7: `TIVE_WEBHOOK_SECRET`, `INGESTION_*`, `loadTiveConfig` aparte y `CONFIG_ENV_VARS` ampliado | **sí** (fijar los nombres en WR; un cambio de una línea) |
| 4 | DM Q1, C5 | Unicidad de alertas: ¿(`alert_id`,`is_closed`) o solo `alert_id`? | (`alert_id`,`is_closed`) y corregir el criterio en `feature_list.json` | no |
| 5 | DM Q6, WR Q4, AC Q1 | ¿`Alert.AlertId` del webhook = `alertId` de REST/PUT? ¿Qué `shipmentId` (público o interno) usan las rutas? | Tratarlos como el mismo ID. AC acepta IDs opacos con `encodeURIComponent`. Si difieren, #7 añade `api_alert_id` por migración. Lo confirma #4 | no (aislado tras la interfaz de AC y una migración posterior) |
| 6 | WR Q2, DM Q4/Q5 | Forma, nulabilidad y fechas de los payloads (incluidos contenedor y vía aérea). ¿Qué fecha es `occurred_at`? Columnas telemétricas | WR guarda el JSON sin interpretar. DM: columnas de R6 anulables + `raw`. `occurred_at` = `RealDate` → `AlertDate` → recepción. Lo confirma #4 | no (parser tolerante en #6) |
| 7 | WR Q3 | Reintentos de Tive, ventana de frescura de `t`, anti-replay | Sin ventana ni deduplicación en WR. Se confirma en #4 | no |
| 8 | WR Q7 | Directorio, plazos e intervalo del respaldo | Directorio privado fuera del repo en un volumen persistente. 2 s para Postgres, recuperación al arrancar y cada 5 s | no (fijar valores en R6/R7, §3) |
| 9 | WR Q7, §3 | Límite de tamaño del cuerpo HTTP | 1 MiB → `413` sin escribir nada. Se revisa con muestras de #4 | no |
| 10 | AC Q2, WR Q5 | `next`: esquema `http`, ¿conserva filtros? ¿`PageNumber` en `/Shipments`? ¿Orden? | Filtros en la 1.ª petición. Seguir `next` reescribiendo el origen a `baseUrl`. Corte si hay bucle | no (aislado en el paginador) |
| 11 | AC Q3, WR Q5 | Esquema y nulabilidad REST, cuerpo del `200` del PUT, `400` frente a `404` | DTOs tolerantes. `200` vacío aceptado. `400`/`404` → `TiveApiError` | no |
| 12 | AC Q5, D6 | Presupuesto de reintentos y tope de `Retry-After` | 3 reintentos para `5xx`/red con backoff desde 500 ms. 3 para `429`. Tope configurable de espera | no |
| 13 | D1 | Precisión de fechas REST (segundos o ms) frente a la unicidad de `readings` | Guardar en ms. #7 normaliza antes del upsert. Lo confirma #4 | no |
| 14 | DM Q2 | PKs: uuid o bigserial | uuid en `incidents` y `users`, bigserial en el resto (añadir `users.id` a R9) | no |
| 15 | DM Q3 | ¿Tabla `shipments`? | No en #2; `shipment_id` como texto sin FK | no |
| 16 | DM Q7 | Base scratch para el test de migración | Derivar `<db>_test` de `DATABASE_URL` | no |
| 17 | DM Q8 | ¿Migrar automáticamente al arrancar? | No: comando `db:migrate` explícito | no |
| 18 | DM Q9 | Retención de `tive_events_raw` | Sin purga en #2 | no |
| 19 | DM Q10 | ¿Email con `citext` o con `lower()`? | Texto + `lower()` en #9. Para garantizarlo en la base, índice único sobre `lower(email)` | no |
| 20 | C6 | ¿Una incidencia por alerta? | Índice único parcial `incidents(alert_id)` | no (se puede aplazar a #6) |
| 21 | D3 | ¿Uno o varios webhooks y secretos? | Un webhook con los 3 flujos y un secreto | no |
| 22 | C10 | ¿Un cliente Tive compartido entre #7 y #10? | Una instancia en `main.ts`. Réplicas múltiples fuera de alcance | no |

---

## 5. Recomendación por spec

### #2 data-model — **aprobar con 6 cambios**
1. R4: añadir `receipt_id uuid NOT NULL UNIQUE` (C1) y `source NOT NULL DEFAULT 'webhook'` con CHECK (C3). Atribuir `error → pending` a #6 (C4).
2. R9: `users.id` uuid PK con `gen_random_uuid()`.
3. R8: fijar la nulabilidad de cada columna y añadir el índice único parcial `incidents(alert_id) WHERE alert_id IS NOT NULL` (C6).
4. R6/R7: precisar el resultado observable de la doble inserción con `ON CONFLICT DO NOTHING`.
5. R11: quitar el GIN de `payload`, o justificar qué lo consume.
6. R14: fijar `apps/api/src/db/` sin "p. ej." y añadir un test de presencia. Actualizar `files_affected` en `feature_list.json`, el criterio de alertas (C5) y el árbol de `docs/architecture.md` (C8).

### #3 webhook-receiver — **aprobar con 5 cambios** (depende de que el cambio 1 de #2 esté aprobado)
1. R8 y diseño: nombrar `receipt_id` como la clave compartida con #2 y que el respaldo guarde también `received_at` (C1, C2).
2. R3, R6 y R7 + diseño: fijar los nombres de variables y sus defectos (`TIVE_WEBHOOK_SECRET`, `INGESTION_SPOOL_DIR`, `INGESTION_DB_TIMEOUT_MS=2000`, `INGESTION_RECOVERY_INTERVAL_MS=5000`) y el patrón de `config.ts` (C7).
3. R1: reescribirlo como criterio observable de aceptación de la firma (§3).
4. R4/R5: aceptar solo objetos JSON y fijar un límite de cuerpo de 1 MiB → `413` sin escritura.
5. Diseño: pool propio de la ingesta con los timeouts de R6, cerrado en el shutdown (C9).
   (Opcional y cosmético: pasar los enlaces a wikilinks, D8.)

### #5 tive-api-client — **aprobar con 6 cambios**
1. R2: no enviar `revoke_existing_tokens` (o enviarlo a `false`) (D5).
2. R4: `401` en `/authenticate` → `TiveAuthError` sin reintento.
3. R6: reescribir el origen completo (`scheme://host[:port]`) al de `baseUrl`, alineado con el diseño.
4. R7: definir la clave del limitador (método + plantilla de ruta + cuenta), 3 reintentos y parseo tolerante de `Retry-After` con tope (Q5, D6).
5. R9: serialización de `ShipmentIds` con comas y de `States` (D4). R1: "desde el objeto de entorno recibido".
6. R12 y tasks: quitar `application/`, añadir un test de presencia del módulo y, en el diseño, una sola instancia compartida en `main.ts` (C10). Secuenciar con #3 el merge de `config.ts`, `.env.example` y `conventions.md` (C7).
