# Cruce de specs #6 event-worker · #9 auth-roles · #11 web-dashboard

> Revisión de solo lectura, 2026-12-07. Fuentes: los borradores en `.worktrees/spec-{event-worker,auth-roles,web-dashboard}/specs/*/`,
> `feature_list.json` (de #6 a #11), `apps/api/src/db/schema.ts`, `apps/api/drizzle/` (de 0000 a 0004), `config.ts` y `config.test.ts`,
> `main.ts`, `app.ts`, `docs/{architecture,conventions,specs}.md` y las decisiones de `specs/data-model`.
> Abreviaturas: EW = #6, AR = #9, WD = #11.

## 1. Contradicciones (entre specs y con el código)

| # | Dónde | Cita | Problema | Resolución propuesta |
|---|---|---|---|---|
| C1 | EW R7 | "la apertura tardía limpiará `closed_at` y añadirá un evento `reopened`" | Si el cierre llega antes que la apertura, la incidencia termina abierta aunque la alerta está cerrada. Incumple el criterio "Eventos fuera de orden quedan correctos". Además, una "reapertura" del mismo `alert_id` no cabe en el dedupe (`alert_id`,`is_closed`): la segunda apertura es `DO NOTHING`. | Derivar el estado del sensor del conjunto de filas de `alerts`. La incidencia está cerrada si existe la fila `is_closed=true` de su `alert_id`, y `closed_at` toma el `occurred_at` de esa fila. Una apertura tardía nunca limpia `closed_at`. Eliminar `reopened` y el caso "reapertura tras cierre" de R6 y R7. Aclarar que la lógica de incidencia se ejecuta aunque el upsert de la alerta no haya insertado nada, y que es idempotente. |
| C2 | EW R2 frente a EW R8 | R2: forma desconocida → "marcarla `error`". R8: "IF falle (… forma desconocida o validación) THEN incrementará `attempts` y la dejará en `pending`…" | Contradicción interna: R2 marca la forma desconocida como `error` directo y R8 la reintenta. | Separar errores permanentes y transitorios. `unknown-shape` y la falta de `DeviceId`, `AlertId` o `IsClosed` pasan a `error` directo. Las excepciones de base de datos o inesperadas aplican la política de reintentos de R8. |
| C3 | EW R6 y R7 frente al esquema de #2 y WD R3 y R5 | EW no fija `opened_at`, que por defecto es `now()` en el esquema (`incidents.opened_at defaultNow`). WD ordena la lista por `opened_at` y ancla la ventana de telemetría a `closed_at`. | Con el defecto, `opened_at` es la hora de proceso y no la de la alerta. Una alerta recuperada por #7 horas después queda mal ordenada. La ventana de 24 h de WD tampoco cubre el evento real. `incident_events.occurred_at` tampoco está definido. | EW fija `opened_at` con el `occurred_at` de la apertura. Si el cierre llega primero, usa provisionalmente el del cierre y lo corrige con el valor menor cuando llega la apertura. `closed_at` toma el `occurred_at` del cierre. `incident_events.occurred_at` toma el `occurred_at` de la alerta que lo provoca. |
| C4 | WD design § "Integración con #6 y #9" frente a EW R7 y la pregunta 8 | WD: "#6 escribe las tablas normalizadas y cambia `incidents.status`". EW: "manteniendo `status` intacto (la resolución … pertenece a #10)". | Contradicción directa. Con EW tal como está, todas las incidencias siguen `open` hasta #10, y el filtro de WD solo distingue estados cuando #10 existe. | Corregir el texto de WD: "#6 escribe `closed_at`; `status` lo cambia #10". Presentar el cierre del sensor con `closedAt` (p. ej. una etiqueta «Condición cerrada»). La pregunta de producto va a H1 (§4). |
| C5 | AR R1 y el diseño frente a WD R2 y el diseño | AR: "futuros `GET /incidents*`" y rutas `/auth/*` en la raíz. WD: rutas bajo `/api/dashboard`, y "Vite reenvía ese prefijo". | Las rutas de WD tienen otro prefijo. El proxy de Vite no reenviaría `/auth/*`, así que el login no funcionaría en desarrollo. | Montar AR en `/api/auth/*` y hacer que el proxy de WD reenvíe `/api` completo. En AR R1, nombrar las cuatro rutas públicas de WD (`GET /api/dashboard/incidents`, `/incidents/{id}`, `/incidents/{id}/telemetry` y `/events`) junto a `GET /health`. |
| C6 | AR "Fuera de alcance" y pregunta 3 frente a WD "Fuera de alcance" | AR: "#11 implemente el formulario de login". WD: "Login, sesión, roles … (#9 y #10)" fuera de alcance. | Ninguna spec cubre la parte "en front" del criterio de #9 ("exige sesión en front y backend"). | AR añade un requisito R11 para `apps/web`: pantalla de login, indicador de sesión y guardia de acciones protegidas (`401` → login, `403` → aviso). Se implementa después de que WD cree `apps/web`. Encaja con `files_affected` de #9, que ya incluye `apps/web/`. |
| C7 | AR R8 y el diseño frente a `config.test.ts` y `docs/conventions.md` | AR: "`ADMIN_EMAIL`, `ADMIN_PASSWORD` … sin exponer contraseñas … ni en `.env.example`". El test exige que toda variable leída esté en `config.ts`, en `CONFIG_ENV_VARS` y en `.env.example` con un valor no vacío. | El script `seed-admin` leería el entorno fuera de `config.ts` y sin entrada en `.env.example`, y el test fallaría. | Añadir `loadSeedAdminConfig(env)` en `config.ts` y poner valores de ejemplo en `.env.example` (`ADMIN_EMAIL=admin@example.com`, `ADMIN_PASSWORD=change-me-please`), como ya se hace con `TIVE_CLIENT_SECRET`. `AUTH_SESSION_SECRET` necesita un valor de ejemplo de 32 caracteres o más. |
| C8 | AR R8 frente a AR R1 y el patrón de #3 | `AUTH_SESSION_SECRET` es "obligatorio". No se dice qué ocurre si falta en `main.ts`. | Si `main.ts` aborta, el tablero público cae por un fallo del login, lo que va contra el criterio "Ver el tablero no requiere sesión". | Seguir el patrón de `TIVE_WEBHOOK_SECRET`: sin el secreto, `/api/auth/*` y las rutas protegidas responden `503` y las lecturas públicas y `/health` siguen funcionando. Si el secreto existe pero no es válido, `ConfigError`. |
| C9 | AR R5 y el diseño (cookie con `role`) frente a AR R7 (`PATCH …/role`) | La sesión firma `{ sub, role, exp }` y `requirePermission` usa ese rol. | Un admin degradado conserva sus permisos hasta que expira el TTL (12 h). | `requireAuth` relee `users` por `sub` en cada petición protegida (una consulta indexada por PK) y responde `401` si el usuario ya no existe. El rol de la cookie solo sirve de pista. |
| C10 | WD design § "migración nueva" frente a `schema.ts` | `schema.ts`: "regenera la migración con `drizzle-kit generate`; nunca se edita el SQL a mano". WD añade una función y triggers que Drizzle no modela. | Hace falta SQL escrito a mano. | Usar `drizzle-kit generate --custom --name dashboard-notify` (crea la entrada en el journal y el snapshot, y pasa `drizzle-journal.test.ts`) y documentar la excepción en el diseño. Usar triggers `FOR EACH STATEMENT` en lugar de `FOR EACH ROW`: los lotes de EW insertan muchas lecturas y un trigger por fila dispararía en vano con `ON CONFLICT DO NOTHING`. |
| C11 | WD R5 (igualdad estricta de `shipment_id`, null con null) frente a EW R3 y R4 | La lectura toma `ShipmentId → Shipment.Id`. La alerta y la incidencia toman `Alert.ShipmentId → ShipmentId → Shipment.Id`. | Si `Alert.ShipmentId` difiere del `ShipmentId` de las lecturas, o si una lectura no trae envío (pregunta 6 de EW), la gráfica sale vacía aunque haya datos del dispositivo. | WD filtra por `device_id` y el rango. Exige igualdad de envío solo cuando ambos lados no son null. Hay que alinear las dos cadenas de EW, o documentar que difieren hasta que #4 lo confirme. |
| C12 | EW R11 | "WHILE esté habilitado" | Ninguna variable ni regla define cuándo está habilitado, así que el requisito no se puede verificar. | Siempre está habilitado cuando arranca la API, porque solo depende de `DATABASE_URL`. Si se quiere apagar, se añade `WORKER_ENABLED` (por defecto `true`) a `CONFIG_ENV_VARS`. |
| C13 | AR, matriz por defecto, frente a R5 | La matriz incluye "Consultar estado en vivo en Tive", pero `Permission` solo define `tive:alert:write`, `tive:sync:run` y `users:manage`. | Una acción no tiene permiso asociado. | Añadir `tive:read` o quitar la fila. Copiar la matriz aprobada en R5 al aprobar la spec, para que el requisito no dependa de una pregunta abierta. |
| C14 | Menor: EW "Fuera de alcance" frente a la decisión 14 de #2 | EW: "las filas en `error` se reencolan manualmente". #2: "Reencolado `error → pending` atribuido a los reintentos del worker". | No es incoherente (el paso `attempts` < max → `pending` es ese reencolado), pero la redacción confunde. | Añadir una línea a EW que diga que la decisión 14 se cumple con R8 y que el reencolado manual solo aplica a `error` definitivo. |

Sin conflicto: ninguna de las tres specs modifica tablas de #2. EW y AR no añaden migraciones. `users.role` y el CHECK `admin|monitorista` coinciden con AR. `incident_events.actor_user_id` (FK RESTRICT) coincide con AR R6. Ninguna toca `TiveApiClient` de #5 (WD lo prohíbe de forma expresa).

## 2. Contratos entre las specs

**Lo que lee WD frente a lo que produce EW**
- WD lee `incidents` (`id`, `status`, `opened_at`, `closed_at`, `device_id`, `shipment_id`) y `readings` (`device_id`, `shipment_id`, `entry_time`, `temperature_celsius`, `humidity_percent`, `light_lux`, `battery_percent`, `latitude`, `longitude`). EW escribe todas esas columnas (R3 y R6), así que el contrato se cumple salvo en C3 (`opened_at`) y C11 (envío).
- SSE: WD no depende de EW, porque los triggers en `incidents` y `readings` capturan cualquier escritor (EW, #7 y #10). Los cambios de cola de EW (`tive_events_raw`) no notifican, lo cual es correcto. Postgres agrupa las notificaciones con el mismo canal y payload dentro de una transacción, de modo que un lote de EW produce un solo `invalidate` si escribe en una única transacción. Si EW confirma cada fila por separado, WD lo absorbe agrupando señales cercanas (está en el diseño). Se recomienda que EW confirme cada fila en su propia transacción, que es el patrón de R8.
- Las escrituras en `alerts` no notifican. Ninguna vista de WD las lee, así que es correcto.

**Sesión y roles de AR frente a las acciones de WD**
- WD es de solo lectura: sus cuatro rutas son públicas y no llevan `requireAuth`. AR R1 debe enumerarlas (C5).
- WD no tiene acciones protegidas. La primera llega con #10 (cambiar estado, que requiere `tive:alert:write`) y #7 (conciliación manual, que requiere `tive:sync:run`). La interfaz de login y las guardias corresponden a AR (C6).
- La cookie `HttpOnly`, `SameSite=Lax`, `Path=/` necesita el mismo origen para la SPA y la API. WD ya lo plantea ("mismo origen"). Falta añadir `Secure` en producción (cambio menor en AR R2).

**Migraciones nuevas y orden**
- EW no tiene. AR no tiene (sesión sin estado).
- WD añade `0005_dashboard-notify` (personalizada, con función y triggers sobre `incidents` y `readings`).
- #7 puede añadir `0006` (`api_alert_id`, decisión 7 de #2) después.
- Como las ramas se escriben en paralelo, la migración que se integre primero obtiene el número. La siguiente se regenera tras el rebase, sin renumerar a mano.

**Conflictos de merge previsibles (no son contradicciones)**
- `config.ts`, `CONFIG_ENV_VARS`, `.env.example` y la tabla de `conventions.md`: EW (`WORKER_*`) y AR (`AUTH_*` y `ADMIN_*`).
- `main.ts`: EW, AR y WD.
- `app.ts` y `AppDependencies`: AR y WD.

**Dependencias con #7, #8 y #10**
- #10 necesita `incidents.shipment_id` y `alert_id` para `PUT /shipments/{id}/alerts/{alertId}/status`. Con `shipment_id` null no puede sincronizar, así que #10 debe definir qué hace en ese caso.
- #10 usa `actorUserId` de AR R6 y escribe `incident_events`. Debe evitar los kinds de EW (`opened` y `closed`) o reutilizarlos de forma coherente.
- #7 debe reutilizar el normalizador y `IncidentLifecycle` de EW: así las alertas recuperadas abren incidencias. Si en cambio #7 encola en `tive_events_raw` con `source='api'`, el clasificador de EW (que espera la forma PascalCase del webhook) necesita un adaptador para la forma REST. EW debería dejar los puertos exportables y nombrarlo en "Alternativas o futuro".
- #8 depende de #7 y lee `tive_events_raw.received_at`. No tiene contacto con las tres specs revisadas.

## 3. Calidad EARS y formato

**Formato:** las tres specs están bien. Todas usan `- **Rn**:` (13 en EW, 10 en AR y 12 en WD) y su traceability tiene exactamente una fila por R-id, lo que pasa la regex de `scripts/validate-feature-gates`. `tasks.md` tiene un bloque por requisito con los tres sub-items. El frontmatter `status: draft` es válido. Al aprobar, cada spec debe pasar a `status: approved` y marcar `[x]` con la fecha.

**Requisitos no verificables o ambiguos**
- EW R6 y R7: no definen el valor de `opened_at`, `closed_at` ni `incident_events.occurred_at` (C3). La semántica de fuera de orden es errónea (C1).
- EW R2 y R8: son contradictorios (C2).
- EW R11: "habilitado" no está definido (C12).
- AR R1: "las rutas de lectura que se registren sin middleware" es tautológico, y el test solo puede usar rutas que no existen. Hay que nombrar rutas concretas.
- AR R5: depende de una "matriz aprobada" que está fuera del requisito (C13).
- AR R6: "acciones administrativas/conciliación": la conciliación no existe en AR. El requisito debe limitarse a `CreateUser` y `ChangeUserRole` y dejar que #7 lo herede. Falta el formato del registro (claves y destino) para poder hacer una aserción.
- AR R8: mezcla configuración y un CLI. Separarlo en R8 (config) y un nuevo R12 (`auth:seed-admin`: idempotencia, rol `admin`, mínimo 8 caracteres y un test de integración). "variables nuevas de runtime" es ambiguo para `ADMIN_*` (C7).
- AR R2: `Secure` no aparece y no se dice qué hacer ante fuerza bruta. Lo mínimo es documentar que no hay rate limit en #9.
- WD R8: "muestra la fecha del punto" no dice si va en tooltip o en leyenda. Debe concretarse un texto o rol comprobable.
- WD R11: "distinguir visualmente" solo es verificable si cada estado tiene un texto o rol fijo. Hay que fijar los textos («Cargando…», «Sin incidencias», «Incidencia no encontrada», «Sin datos para este sensor» y «No se pudo cargar · Reintentar»).
- WD R1, R7, R10 y R12 exigen "prueba de navegador", pero no se nombra la herramienta. Proponer Playwright como devDependency de `apps/web` e indicar cómo se instalan los navegadores en `init.sh` y CI. Hay que decidirlo antes de implementar para no bloquear R1.
- WD R5 es denso pero verificable. Conviene dividirlo en R5a (rango y validación) y R5b (puntos, truncado y ubicación). Es opcional.

## 4. Preguntas abiertas consolidadas

| # | Spec(s) | Pregunta | Propuesta por defecto | ¿Humano? |
|---|---|---|---|---|
| H1 | EW P8 · WD R4 y C4 | ¿El cierre de la alerta del sensor resuelve la incidencia? ¿Cómo aparece en la lista una incidencia `open` con la condición cerrada? | No se resuelve sola: el worker solo fija `closed_at` y la resolución es una acción humana (#10). La lista muestra «Abierta · condición cerrada» cuando `closedAt` no es null. | **sí** |
| H2 | AR P1 | Matriz de permisos `admin`/`monitorista`. | La tabla de AR P1, con la fila "consultar en vivo" asociada a `tive:read` (C13). | **sí** |
| H3 | AR P4 | ¿La auditoría de acciones administrativas (usuarios y conciliación) puede vivir solo en stdout o tiene que persistirse? | Registro JSON en stdout en #9. Una tabla `audit_log` se añadiría con su propia migración si se exige retención. | **sí** |
| H4 | WD P1 | ¿Qué datos se ven sin sesión, con qué precisión geográfica, y se muestran el tipo de alerta o el dispositivo en la lista? | Proyección mínima (UUID, estado y fechas) y coordenadas con 2 decimales. Sin IDs externos ni direcciones. Un despliegue equivale a una frontera de datos. | **sí** |
| H5 | WD P2 | ¿Qué proveedor de teselas y qué atribución? Implica exponer datos a terceros, licencia y coste. | Teselas del mismo origen en producción, locales en test, y atribución visible. | **sí** |
| 6 | EW P1 · C12 | ¿Cómo se dispara el worker y cuándo está habilitado? | Bucle propio en `main.ts`, como la recuperación de #3, siempre activo. `WORKER_ENABLED` es opcional. | no |
| 7 | EW P2 y P3 | ¿Tamaño de lote y número de intentos? | 100 filas y 5 intentos, configurables. | no |
| 8 | EW P4 | ¿Una alerta genera también una lectura? | No; su telemetría queda en `alerts.raw`. | no |
| 9 | EW P5 · C2 | ¿Qué se hace con una forma desconocida? | `error` directo, sin reintentos (error permanente). | no |
| 10 | EW P6 · C11 | ¿Qué identifica el envío y cómo se cruza en la telemetría? | `ShipmentId` y después `Shipment.Id`. WD filtra por dispositivo y exige igualdad de envío solo cuando ambos lados no son null. | no |
| 11 | EW P7 | ¿El `AlertId` del webhook equivale al `alertId` de la REST? | Ya está decidido (decisión 7 de #2). | no |
| 12 | EW P9 y P10 | ¿Zona horaria de las fechas sin sufijo y epoch en segundos? | UTC, y 10 dígitos se interpretan como segundos. | no |
| 13 | EW · C1 y C3 | ¿Qué semántica tiene una alerta fuera de orden, y qué valores toman `opened_at` y `closed_at`? | El estado se deriva de las filas de `alerts` y se usan los `occurred_at` (C1, C3). | no |
| 14 | AR P2 · C9 | ¿Mecanismo de sesión, TTL y rol obsoleto? | Cookie HMAC sin estado, 12 h, `Secure` en producción, y rol releído de `users` en cada petición protegida. | no |
| 15 | AR P3 · WD · C6 | ¿Quién construye el login en `apps/web`? | #9, con un nuevo R11, después del scaffold de #11. | no |
| 16 | AR P5 · C7 | ¿Cómo se crea el primer admin? | `auth:seed-admin` con `loadSeedAdminConfig` y valores de ejemplo en `.env.example`. | no |
| 17 | AR · C8 | ¿Qué pasa si falta `AUTH_SESSION_SECRET`? | `/api/auth/*` y las rutas protegidas responden 503, y el tablero sigue arriba. | no |
| 18 | AR · C5 | ¿Bajo qué prefijo van las rutas de auth? | `/api/auth/*`, con un proxy de `/api` en Vite y producción. | no |
| 19 | WD P3 | ¿Ventana y límite de la telemetría? | 24 h (o anclada a `closed_at`), 1000 puntos y aviso de truncado. | no |
| 20 | WD P4 | ¿Volumen de SSE? | Un único `LISTEN` por proceso, señales sin datos, agrupación de cambios y snapshot al reconectar. | no |
| 21 | WD · C10 | ¿Cómo se crea la migración de NOTIFY? | `drizzle-kit generate --custom` con triggers `FOR EACH STATEMENT`. | no |
| 22 | WD R1 y R10 | ¿Con qué herramienta se prueba en navegador y quién sirve la SPA en producción? | Playwright. En producción, un proxy de mismo origen o `serveStatic` de Hono sobre `apps/web/dist`. | no |

## 5. Orden de implementación recomendado

1. **#6 event-worker.** Solo depende de #2 y #3, que ya están hechas. Produce los datos reales de #11 y #10 y no toca `app.ts`.
2. **#11 web-dashboard.** Puede empezar en paralelo con #6 porque sus tests siembran las tablas, pero conviene integrarlo después de #6 para validar el E2E y el criterio `opened_at`. Crea `apps/web`, el proxy `/api` y la migración `0005`.
3. **#9 auth-roles.** El backend puede ir en paralelo con #6. La parte web (el nuevo R11) va después de #11. Hay que integrar los cambios de `config.ts`, `main.ts` y `app.ts` tras #11.
4. **#10 alert-status-sync.** Depende de #9 (sesión, permiso y `actorUserId`), #6 (`incidents` con `alert_id` y `shipment_id`) y #5. #11 refleja sus cambios por SSE sin trabajo extra.
5. **#7 reconciliation.** Depende de #5 y #6 (reutiliza el normalizador y `IncidentLifecycle`) y de #9 para el disparo manual (`tive:sync:run`).
6. **#8 gap-detection.** Depende de #7.

## 6. Recomendación por spec

**#6 event-worker: aprobar con 5 cambios**
1. Rehacer R7 y retocar R6 según C1: estado derivado de las filas de `alerts`, una apertura tardía no reabre, y fuera `reopened`. Indicar que la lógica de incidencia se ejecuta aunque el upsert no inserte nada.
2. Separar errores permanentes y transitorios en R2 y R8 (C2).
3. Definir los valores de `opened_at`, `closed_at` e `incident_events.occurred_at` (C3).
4. Concretar "habilitado" en R11 (C12).
5. Añadir una nota en el diseño: confirmar cada fila en su propia transacción, y dejar los puertos del normalizador e `IncidentLifecycle` listos para reutilizarse en #7. Añadir también la nota sobre la decisión 14 de #2 (C14).

**#9 auth-roles: aprobar con 7 cambios**
1. Prefijo `/api/auth`, y R1 con las rutas públicas de #11 nombradas (C5).
2. Nuevo R11 para el login y las guardias en `apps/web` después de #11 (C6).
3. Rol releído de `users` en cada petición protegida (C9).
4. Sin `AUTH_SESSION_SECRET`, auth responde 503 y lo público sigue funcionando (C8).
5. `ADMIN_*` pasan por `config.ts` con valores de ejemplo en `.env.example`, y R8 se separa en config y un nuevo R12 para `seed-admin` (C7).
6. `Secure` en producción y una nota de que no hay rate limit en R2.
7. Permiso para la fila "consultar en vivo" y la matriz aprobada copiada en R5 (C13). Limitar R6 a las acciones de #9.

Además, la spec necesita que el humano decida H2 y H3.

**#11 web-dashboard: aprobar con 5 cambios**
1. Corregir el texto "#6 cambia `incidents.status`" y mostrar la condición cerrada con `closedAt` (C4).
2. Migración `--custom` con triggers `FOR EACH STATEMENT` documentados (C10).
3. Relajar en R5 la igualdad de `shipment_id` (C11).
4. Proxy de `/api` completo, no solo de `/api/dashboard` (C5).
5. Fijar en R11 los textos de cada estado, el formato de fecha de R8, y la herramienta de navegador (Playwright) con su instalación en `init.sh`.

Además, la spec necesita que el humano decida H1, H4 y H5.
