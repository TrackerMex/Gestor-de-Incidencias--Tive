# impl: audit-and-tive-live (#18, TIV-18)

Fecha: 2026-12-08

## Archivos creados

- `apps/api/src/auth/{domain,application,infrastructure}/`. Contrato, lectura paginada en Drizzle, proyección permitida y ruta de auditoría.
- `apps/api/src/incidents/{domain,application,infrastructure}/`. Lectura del vínculo, consulta interactiva, ruta protegida y pruebas de integración con Postgres y transporte Tive falso.
- `apps/api/drizzle/0013_audit-read-index.sql` y su snapshot. Índice compuesto de orden para `audit_log`.
- `apps/web/src/components/AuditLogView.svelte` y `TiveLivePanel.svelte`. Vistas autónomas listas para montar tras #16. Sus modelos, cancelación y pruebas unitarias están en `apps/web/src/lib/`.

## Archivos modificados

- `apps/api/src/{app,main}.ts`, permisos de autenticación y sus pruebas. Montaje de las dos rutas y reutilización de las guardias de #9.
- `apps/api/src/incidents/infrastructure/drizzle-operator-store.ts`. Reutilización de la lectura de una referencia de alerta normalizada.
- `apps/api/src/tive-api/`. Lecturas cancelables con el cliente, sus credenciales, su token compartido y su limitador existentes.
- `apps/api/src/config/config.ts`, `.env.example` y `docs/conventions.md`. Configuración del plazo total de 8 s.
- `apps/api/src/db/schema.ts` y journal de Drizzle. Índice de auditoría.
- `apps/web/src/lib/api.ts`. Funciones de lectura de ambas rutas mediante el cliente de sesión existente.
- `specs/audit-and-tive-live/traceability.md`. R1–R13 con test y commit, sin filas
  pendientes (`c7e3127` backend, `aa07a15` integración).

## Requisitos cubiertos

| Requisitos | Evidencia |
| --- | --- |
| R1–R4 | `audit-and-tive-live.integration.test.ts`. Permiso vigente, búsqueda literal, cursor preciso con empates y registros nuevos, proyección sin datos crudos. |
| R6–R9 | `audit-and-tive-live.integration.test.ts`. Rutas montadas en `createApp`, guardias, IDs resueltos en servidor, alerta exacta en una página posterior y verificación de solo lectura. |
| R10–R11 | `audit-and-tive-live.integration.test.ts`. Cuota de seis consultas por minuto, una simultánea por operador y cuatro por proceso. Cancelación de páginas, conservación del token de otros consumidores, 429 remoto, plazo, credenciales y resultados parciales. |
| R5 y R12, parciales | `audit-and-tive-live.test.ts`. Cliente HTTP local, cancelación de respuestas obsoletas, búsqueda y detalle de auditoría, errores y espera de Tive. Componentes autónomos sin montaje en las pantallas. |
| R13, parcial | Arquitectura, tipado y regresiones de las suites existentes. Las pruebas de navegador y la comparación visual propias de #18 requieren el montaje. |

## Decisiones de diseño

- Auditoría usa el permiso `audit:read`, limitado a admin. El cursor conserva la precisión de Postgres y el ID decimal completo. La búsqueda opera sobre actor, acciones conocidas e IDs de incidencias vinculadas, y la respuesta proyecta solo metadatos permitidos.
- La consulta conserva los estados locales de la incidencia y utiliza solo lecturas del cliente de Tive compartido. Muestra la condición del sensor y la medición disponible. La resolución remota queda sin dato hasta verificar un contrato GET según la decisión humana del 2026-12-08.
- Ambos servicios son de lectura. La consulta en vivo y su control de frecuencia no escriben filas. La migración añade únicamente el índice y se verificó en las bases temporales de prueba.

## Verificación de la entrega

- `pnpm install` completado con el lockfile existente.
- Pruebas nuevas de integración con Postgres y Tive falso: 6 pasaron.
- Pruebas unitarias nuevas del cliente y modelos web: 4 pasaron.
- `pnpm typecheck`: pasó sin errores ni avisos de Svelte.
- `./init.sh` validó el harness y ejecutó el build de Vite mediante el pretest web. Pasaron 401 pruebas unitarias de API, 46 unitarias web, 24 unitarias de raíz y los 66 E2E existentes.
- La primera pasada de integración falló porque la URL aislada apuntaba a una base sin crear y tres archivos de pruebas existentes se conectan directamente a esa base. Repetí `pnpm test:integration` con una base temporal dedicada y pasaron las 170 pruebas de integración de API y las 4 de raíz. La base temporal se eliminó después. Postgres de Compose quedó activo.
- Volví a ejecutar las 401 pruebas unitarias de API y el tipado sobre el estado final. Ambos pasaron.

## Integración en pantalla (2026-12-08, rama TIV-18-audit-and-tive-live, commit `aa07a15`)

Montaje de los dos componentes aprobados sobre la consola de #16 ya fusionada.
`App.svelte`, `Console.svelte` y los botones de cierre del detalle quedan intactos
(los toca Codex con #17 en paralelo): en `Detail.svelte` solo se monta el panel.

### Archivos creados

- `apps/web/tests/audit-tive-live.spec.ts`. E2E de R5/R12/R13 con axe y capturas
  deterministas. Puertos propios 47241/57241 y BD scratch `web-audit-tive-live`.
- `apps/web/tests/screenshots/admin-auditoria-oscuro.png`,
  `admin-auditoria-claro.png`, `detalle-tive-live.png`. Evidencia visual para
  comparar con `Admin.dc.html` y `Main.dc.html`.

### Archivos modificados

- `apps/web/src/pages/Admin.svelte`. `AuditLogView` como cuarta sección
  «Auditoría» (nav: Usuarios → Catálogo → Auditoría → Conciliación, con la pista
  «Quién hizo qué y cuándo» de la maqueta). `canRead` deriva de la guardia
  existente (`view.kind === 'ready'`, solo admin verificado por `getMe`); la
  sección se oculta tras «Permisos insuficientes» y el acceso directo por
  `/admin/auditoria` (o `#sec-auditoria`) aplica la misma guardia. `actorId` es
  `session.user.id` y al perder el permiso se limpian filas y peticiones.
- `apps/web/src/pages/Detail.svelte`. Solo montaje: `TiveLivePanel` con
  `incidentId` y `actorId`; sin sesión, aviso «Inicia sesión para consultar
  Tive.». El componente ya muestra «Resolución en Tive no disponible», hora de
  México, condición, medición y avisos, sin consultar al montar ni por SSE y sin
  reintentos ante 429.
- `apps/web/src/components/TiveLivePanel.svelte`. Solo `title="Consulta en vivo
  a la API de Tive"` en el botón (maqueta `Main.dc.html`).
- `specs/audit-and-tive-live/traceability.md`. R5/R12/R13 apuntan al E2E nuevo
  con el hash `aa07a15`.

### Requisitos cubiertos (E2E)

- R5: cuarta sección visible solo a admin, buscador «Usuario, acción o
  incidencia», tabla «Fecha y hora (México) | Quién | Acción | Detalle» con
  `America/Mexico_City` independiente del navegador (12:00 UTC → 06:00 MX en
  diciembre); buscar reinicia el cursor, Siguiente/Anterior lo siguen; carga,
  «Sin resultados», error 503 con «Reintentar» y descarte de respuestas tardías;
  anónimo/monitorista sin nav y directo bloqueado.
- R12: sin sesión se oculta botón+resultado y hay aviso; con sesión la consulta
  es explícita (cero llamadas al montar), bloquea el segundo clic, muestra hora
  MX, condición, resolución no disponible, datos del envío y `Estado en Tive`
  local por separado; 429 respeta la espera sin reintentar; cambiar de
  incidencia o cerrar sesión retira el resultado y descarta tardías.
- R13: axe sin `serious`/`critical` en auditoría (oscuro+claro) y detalle con
  consulta; capturas deterministas comparadas textualmente con la maqueta
  (orden del nav, pista, cabeceras, «Consultar en Tive» con su title).

### Decisión de diseño

- No se tocan `det-actions` ni botones de cierre del detalle para no colisionar
  con #17; el panel vive como sección propia tras las tarjetas. El aviso sin
  sesión usa el mismo texto que `liveMessage('unauthorized')`.

### Verificación de la entrega

- `pnpm install --frozen-lockfile` en el worktree: verde.
- `pnpm typecheck`: 0 errores y 0 avisos (incluye `Admin.svelte`/`Detail.svelte`).
- Unitarias web `audit-and-tive-live.test.ts`: 4/4 en verde.
- E2E nuevo `apps/web/tests/audit-tive-live.spec.ts`: 8/8 en verde en corridas
  aisladas y junto a `analytics-a11y.spec.ts` (10/10). Puertos propios
  47241/57241 y BD scratch `web-audit-tive-live`, sin colisión con otras suites.
- `./init.sh` completo (con #17 en paralelo en otro worktree contra el mismo
  Postgres): dos intentos. En ambos, los 8 E2E propios pasaron cuando sus
  servidores levantaron; los fallos fueron rotativos en specs preexistentes
  (`r11-states`, `gap-webhook`, `ops-actions`, `r10-live`, una vez
  `EADDRINUSE` transitorio en el propio arranque): el otro worktree usa los
  mismos tags de BD scratch, y su `DROP DATABASE` tira la siembra ajena a mitad
  de suite. Causa ambiental, no regresión (los mismos specs pasan aislados).
  Tras fusionar `main` (#17 dentro) se repiten abajo los E2E afectados
  (`ui-*`, `audit`) ya sin paralelo.
- Post-fusión (`6f226d5`, sin conflictos): `pnpm typecheck` 0 errores, build
  Vite verde y E2E afectados 43/43 en verde (`ui-a11y`, `ui-console`,
  `ui-extensions`, `ui-login`, `ui-paginas`, `ui-responsive`, `ui-theme`,
  `audit-tive-live` 8/8). Capturas regeneradas con la UI fusionada.
