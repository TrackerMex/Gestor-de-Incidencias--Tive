# Explore: front actual vs maqueta `docs/design/maqueta`

Rama: `main` · Solo lectura (sin cambios de código ni commits).
Grafo: `graphify-out/graph.json` existente, usado para outlines (`outline App.svelte`, `List.svelte`, `Detail.svelte`, `Analytics.svelte`, `Admin.svelte`, `api.ts`).

## 1. Pantalla por pantalla: coincide vs falta

Leyenda: ✅ coincide · 🟡 parcial · ❌ falta. Rutas de archivo del front: `apps/web/src/`.

### 1.1 Consola `Main.dc.html` → HOY: `List.svelte` (`/`) + `Detail.svelte` (`/incidents/:id`)

| Elemento (maqueta) | Estado | Detalle |
|---|---|---|
| Tokens `.t-oscuro/.t-claro`, `.sev`, radios 6/8/4, base 14 px, KPIs 26 px mono | ✅ | `app.css` copia exacta los hex, radios y tipografías |
| Tipografía IBM Plex Sans/Mono | 🟡 | Solo el `font-family`; las fuentes **no están empaquetadas** (sin fontsource ni Google Fonts en `index.html`): en CI cae a `system-ui` |
| Cabecera: logo TM, «TRACKER MÉXICO GPS», nav Vistas (Monitoreo/Histórico/Analítica/Modo muro/Admin) | ❌ | `App.svelte`: solo `h1` + `WebhookIndicator` + bloque sesión; la nav `Vistas` vive en el **pie** con solo Monitoreo/Analítica |
| Indicador «Webhook Tive en línea · hace N s» | ✅ | `WebhookIndicator.svelte` + `webhook-status-board.svelte.ts` + `webhook-status-view.ts` (`role=status`, `title` con hora MX) |
| Selector de voz (Todas/Críticas y relevantes/Solo críticas/Silenciada) | ✅ | Grupo «Modalidad de avisos» en `List.svelte` + `audio-board.svelte.ts` (persistencia `localStorage`) |
| Botón Actualizar | ❌ | No existe; el vivo es solo SSE (`sse.ts`) |
| Exportar Excel en cabecera (con sesión) | 🟡 | Existe pero **en la sección Histórico** (`List.svelte`), con aviso de truncado; sin sesión se oculta ✅ |
| Usuario `OP · rol · turno` + Salir | 🟡 | `email · rol` + Salir; sin avatar/iniciales ni «Turno matutino» |
| Franja KPIs (6 tarjetas, 26 px mono, meta, cerradas en turno) | 🟡 | `Histórico` muestra la misma información como **lista `<ul>` sin estilos de tarjeta** (`Abiertas/Críticas/…/Resueltas en turno`); falta formato 26 px y nota de meta |
| Cola 380 px: buscador, chips con conteos, filas (badge `.sev`, ID, **antigüedad**, evento, dispositivo·envío·tipo, dueño, «Simulación»/«Condición cerrada») | 🟡 | Buscador + chips (sin conteos) + estado + vistas existen; **falta**: badge `.sev` (solo texto `Severidad: X`), **antigüedad por fila** (solo fecha `formatMxDate`), título del evento (solo `alertType`), dueño por fila, badge «Simulación», badge «Condición cerrada» (solo texto vía `statusLabel`) |
| Detalle + contexto en 3 columnas simultáneas | ❌ | `Detail.svelte` es **ruta aparte** (`/incidents/:id`); no hay vista de 3 columnas |
| Detalle: tarjetas lectura / tiempo sin cerrar / estado en Tive, ubicación, protocolo checklist, observaciones | 🟡 | Todo existe salvo **«Consultar en Tive»** (no hay botón ni llamada en el front) y «Estado en Tive» usa `syncLabel` del outbox, no lectura viva |
| Mapa Leaflet + pin pulsante + atribución OSM | ✅ | `Detail.svelte` (Leaflet + `circleMarker`, atribución visible; tests la stubbean con `stubTiles`) |
| Bitácora en línea de tiempo | 🟡 | Lista plana `Bitácora operativa`; sin línea de tiempo con puntos de color por evento |
| Pie SSE + atajos J/K/A/C// | 🟡 | Pie con «En vivo (SSE) · Hora de México» ✅; **atajos de teclado inexistentes** |
| Toggle tema oscuro/claro | ❌ | CSS de `data-theme="light"` existe pero `index.html` fija `data-theme="dark"` y no hay control para cambiarlo |

### 1.2 `Analitica.dc.html` → HOY: `Analytics.svelte` (`/analytics`)

| Elemento | Estado | Detalle |
|---|---|---|
| Chips Hoy/7 días/30 días + rango Desde/Hasta + etiqueta «01–07 dic · hora de México» | ✅ | Grupo `Periodo` + form `Rango libre` (convierte a UTC con `mxDayStartUtc/EndUtc`); falta la etiqueta textual del rango activo |
| 4 tarjetas KPI (valor 28 px + nota: +12 %, Meta 05:00, tasa, reincidentes) | 🟡 | Misma información en `<ul>` sin tarjetas; «sin datos» ✅ (spec); faltan notas comparativas y formato KPI |
| Grid 2×2 (tipo / hora / severidad / top 10) | 🟡 | Secciones apiladas, no grid; por tipo con barras ✅-equivalente en tabla; hora con **uPlot lineal + tabla** (maqueta: 24 barras + eje 00–23); severidad como **lista** (maqueta: barra apilada + % + tasa en meta) |
| Tabla top 10 (`# / Dispositivo / Envío / Incidencias / Más frecuente`) | 🟡 | Columnas Dispositivo/Tipo/Incidencias/Última: falta `Envío` y `#`; «Más frecuente» ≈ Tipo ✅ |
| Tabla reincidentes (`Dispositivo / Tipo / Veces / Última / Estado`) | 🟡 | Falta columna `Estado de la última` |
| Pie «Visible sin sesión… / Exportar a Excel requiere sesión» | ❌ | No hay pie propio en la vista |

### 1.3 `Movil.dc.html` (390×844) → HOY: responsive fluido

| Elemento | Estado |
|---|---|
| Tab inferior Alertas/Mapa/Histórico/Turno (52 px, iconos) | ❌ |
| Banner `role=status` «N críticas sin atender · la más antigua lleva MM:SS» | ❌ (hay `role=alert`/`status` de audio y KPIs, pero no este banner) |
| Tarjetas 44 px con Atender/Ver detalle, borde `#5A2328` en críticas | ❌ (botones estándar, sin targets 44 px) |
| Sin desplazamiento horizontal a 360 px | ✅ (tests `r12-keyboard`, `dashboard-a11y`, `analytics-a11y` lo fijan) |

### 1.4 `VideoWall.dc.html` (1920×1080) → HOY: nada

Modo muro no existe: sin ruta, sin reloj gigante MX + «vista pública», sin grid de 5 resúmenes, sin mapa de pines por severidad, sin tira «Últimos eventos». El reloj público más cercano es el pie SSE.

### 1.5 `CierreGuiado.dc.html` → HOY: formulario inline en `Detail.svelte`

El resolver actual (`outcome` select + checklist de protocolo + notas + Resolver) cubre los 4 resultados y notas obligatorias, pero no es un `role=dialog` modal: sin radio-cards 2×2, sin aviso «queda un paso pendiente», sin pie Cancelar/Confirmar (usa submit + `actionError` con 400/409/503).

### 1.6 `Login.dc.html` → HOY: diálogo modal en `App.svelte`

Modal `Iniciar sesión` con Correo/Contraseña/Entrar/Cancelar + error «Credenciales inválidas» ✅. Falta respecto a la maqueta: página dedicada centrada (logo TM, nota «No necesitas sesión…», enlace «Volver al tablero público»), estado «Verificando…» en el botón, aviso `role=status` de sesión expirada en `--rel`, bordes `--crit` en error.

### 1.7 `Admin.dc.html` → HOY: `Admin.svelte` (`/admin`)

Usuarios (conteo + tabla catálogo con Editar/Guardar/Cancelar) y Conciliación («Conciliar ahora», última ronda, `RECON_*`) ✅. **Falta la sección Auditoría** (tabla Fecha MX/Quién/Acción/Detalle + buscador) aunque el backend la registra. La nav lateral de 4 secciones no existe (todo apilado).

## 2. Piezas reutilizables para la consola de una sola pantalla

Todo en `apps/web/src/lib/` + `components/`, ya probado por unit tests y Playwright:

| Pieza | Archivo | Encaje en la consola |
|---|---|---|
| Llamadas + guardias 401/403 | `lib/api.ts` (`apiFetch`, `fetchJson`, `setSessionHandlers`, `ApiError`) | Una sola suscripción de handlers en la consola; `getIncidents/getKpis/getIncident/getTelemetry/getAnalytics/downloadExport` + acciones `postAttend/postResolve/postObservation/postRequeue` |
| Sesión global | `lib/auth.svelte.ts` (`session`, `login/logout/refreshSession`) | Cabecera única (login modal, `forbiddenNotice`); el resto de paneles solo leen `session.user` |
| Vivo SSE | `lib/sse.ts` (`DashboardStream`) + `reloadToken` en `App.svelte` | Una instancia en la consola; `invalidate` → recarga cola + detalle + KPIs; `audioSignal` alimenta voz |
| Voz | `lib/audio-board.svelte.ts` (`audioUi`, `initAudioBoard`, `enableAudioBoard`, `setAudioMode`), `audio-engine.ts`, `audio-policy.ts`, `audio-log.ts`, `arrivals-consumer.ts`, `components/AudioNotice.svelte`, `components/AudioLogView.svelte` | El selector de voz de la cabecera + aviso + bitácora; sin cambios, mover el bloque existente |
| Webhook | `lib/webhook-status-board.svelte.ts` + `components/WebhookIndicator.svelte` + `lib/webhook-status-view.ts` | Indicador de cabecera tal cual |
| Hora MX | `lib/format-mx.ts` (`MX_LABEL`, `formatMxDateTime/Date`, `mxDayStartUtc/EndUtc`) | Etiquetas «Hora de México» y tooltips de toda la consola |
| Etiquetas | `lib/types.ts` (`statusLabel`, `severityLabel`, `SEVERITY_LABELS`) | Filas, detalle y gráficas; el badge `.sev` de la maqueta se pinta encima sin tocar la lógica |
| Gráficas/mapa | `uplot` + `leaflet` ya cableados en `Detail.svelte` | Mapa y telemetría del panel central; uPlot reutilizado en `Analytics.svelte` |

Composición propuesta: nueva ruta (p. ej. `/consola` o `/` por defecto en escritorio) que monta `<List modoCola onSelect>` + `<Detail id>` + columna de contexto lado a lado ≥1280 px, compartiendo `reloadToken/session/stream/audio`; el id seleccionado vive en la URL (`/consola/:id`) para enlace profundo; bajo 768 px se conservan las rutas actuales (equivalente móvil). `List` y `Detail` ya reciben `onNavigate/onBack` y `reloadToken`, así que el cambio es composición, no reescritura.

## 3. Tests Playwright que dependen de la estructura actual (se romperían)

Harness: `apps/web/tests/*.spec.ts`, cada archivo levanta API+`dist` en puertos fijos (`workers: 1`). Todo test hace `pretest → vite build`, así que un renombre rompe en tiempo de ejecución, no de compilación.

- **Rutas**: `/` (20 gotos: r1-spa, r7, r11, dashboard-*, auth, gap), `/incidents/:id` (r1-spa, r8-detail ×2, ops-actions ×4), `/admin` (6), `/analytics` (4), `/?status=open|resolved`, `/?q=dev-b`, `/?view=critical`, `/deviceId=dev-a`. Cambiar el enrutado (consola `/consola/:id`, muro `/muro`) exige actualizar cada `goto`/`toHaveURL`.
- **Selectores globales frágiles**: `getByRole('button', {name})` hace match por **subcadena** (lección #14: hubo que renombrar «Todas»→«Historial completo» por colisión con el modo de audio). Nombres en uso: Iniciar sesión, Entrar, Salir, Administración, Activar audio, Todas, Críticas y relevantes, Solo críticas, Silenciada, Todos, Abiertas, En progreso, Resueltas, Siguiente, Reintentar, Exportar Excel, Atender, Resolver, Añadir observación, Reprogramar sincronización, Volver al listado, Hoy, 7 días, 30 días, Aplicar rango/filtros, Historial completo, Críticas, Sin atender, Mías, Simulaciones, Temperatura, Humedad, Luz, Batería, Guardar, Editar, Conciliar ahora. Añadir botones de cabecera **antes** del contenido rompe el orden de tab.
- **Orden de tab** (`r12-keyboard.spec.ts`, `dashboard-a11y.spec.ts`): bucles que tabulan hasta 10/20 paradas esperando `Abiertas`, link del incidente y `Volver al listado`. Cualquier foco nuevo previo a la lista (nav de cabecera, banner, disclosure abierto) los rompe; el fix #14 (filtros avanzados en `<details>` colapsado) debe mantenerse.
- **Textos asertados**: `Vista pública · solo lectura`, `En vivo (SSE)`, `Hora de México`, `Cargando…`, `Sin incidencias`, `No se pudo cargar`, `puede estar desactualizado`, KPIs (`Total: N`, `Abiertas: N`), `Sin datos para este sensor`, `Ubicación no disponible`, `Última lectura: …`, `Pendiente de sincronizar`, `http_500`, `Permisos insuficientes`, `Usuarios: 2`, `Sin ronda en curso`, tablas de analítica (`Temperatura alta`, `Crítica: 2`, `Sin reincidentes en el periodo`, `sin datos`).
- **Estados/sesión**: `Exportar Excel` solo con sesión (`dashboard-export`); diálogo `Iniciar sesión` y `Permisos insuficientes` (`auth-session`, `admin-catalog`); `401/403` abren login/aviso vía `apiFetch`.
- **Red/imágenes**: `stubTiles` (tiles OSM) en casi todos; `page.route('**/api/dashboard/incidents**')` con retardo (r7), `**/api/alert-catalog/**`, `**/api/analytics**` (503), `**/api/auth/users**` (401), `**/api/dashboard/events` abort. Los canvas uPlot/Leaflet ya pintan en los tests actuales sin screenshots.
- **Viewports**: 360×640/800 (`r12-keyboard`, `dashboard-a11y`, `analytics-a11y`) con `scrollWidth <= innerWidth + 1`.

## 4. Propuesta de capturas de comparación visual (Playwright `toHaveScreenshot`)

Nuevo `apps/web/tests/visual-maqueta.spec.ts` (puertos nuevos, p. ej. API 47240/WEB 57240), seeds fijas relativas a `Date.now()` (patrón `analytics.spec.ts`: inmunes al reloj) + `alert_catalog` + `incident_events` vía `queryDb`:

| Captura | Ruta/estado | Viewport |
|---|---|---|
| Consola clara/oscura | `/` con sesión monitorista y filtro que deje 3–4 filas | 1440×900 ×2 temas |
| Detalle | `/incidents/:id` con telemetría (seed con lecturas fijas) | 1440×900 |
| Analítica | `/analytics` rango fijo con datos | 1440×900 |
| Muro (cuando exista) | `/muro` | 1920×1080 |
| Móvil | `/` y `/analytics` | 390×844 |

Determinismo:

- `toHaveScreenshot({ animations: 'disabled', caret: 'hide', maxDiffPixels: 200 })`; instantáneas por **locator** (`header`, sección KPIs, cola) además de página completa para localizar regresiones.
- Reloj fijo: seeds relativas a `Date.now()` para ventanas de periodo; para textos absolutos MX usar seeds ISO fijas lejanas al presente solo en vistas sin ventana temporal (detalle: `formatMxDateTime` es puro).
- Enmascarar lo dinámico con `mask: [webhook age, elapsedMinutes, uPlot canvas, mapa Leaflet]`; el canvas uPlot varía por GPU/fuentes: o se enmascara o se le da `maxDiffPixelRatio: 0.02`.
- Fuentes: hoy Plex **no está empaquetada** (cae a system-ui; distinto render por SO). Opción A (recomendada): añadir `@fontsource/ibm-plex-sans` + `ibm-plex-mono` pineados y `document.fonts.ready` antes de capturar. Opción B: capturas solo de layout con `mask` sobre textos (pierde la mitad del valor).
- Tema: `index.html` fija `data-theme="dark"`; para claro, `page.evaluate(() => document.documentElement.setAttribute('data-theme','light'))` + `await page.waitForTimeout(100)` antes de capturar (no hay toggle en UI).
- Red: `stubTiles` siempre; `page.route('**/api/dashboard/events', r => r.abort())` para congelar el vivo; `await page.waitForLoadState('networkidle')` + espera de texto estable (`Total: N`).
- Estado limpio: contexto nuevo por test (Playwright ya lo hace), `localStorage.clear()` (modo de audio persistido) en `beforeEach`.
- Baselines en `tests/__screenshots__/` versionados; primera corrida con `--update-snapshots` en Linux CI como referencia; documentar que macOS/Windows pueden diferir en subpíxel (aceptar `maxDiffPixels`, no píxel-perfect).

## 5. Riesgos y orden sugerido

**Riesgos**
1. **Tests de tab-order** (`r12-keyboard`): tolerancia 10/20 paradas; ya obligó al `<details>` colapsado en #14. Mitigación: no añadir focos antes de la cola; si la cabecera crece, actualizar los bucles a la vez.
2. **Colisiones de nombre accesible** (match por subcadena): auditar cada etiqueta nueva contra la lista del §3.
3. **Contrato URL** (`?status/view/deviceId/q`, `/incidents/:id`, `/analytics`, `/admin`): la consola de una pantalla debería leer/escribir los mismos params, no inventar otros.
4. **Formatos de texto asertados** (KPIs `Total: N`, estados): cambiar «Abiertas: 7» por tarjetas 26 px mantiene el texto si se conserva el string.
5. **uPlot/Leaflet en píxeles**: canvas dependiente de plataforma; enmascarar o tolerar.
6. **Fuentes no empaquetadas**: cualquier screenshot tipográfico es inestable entre SO hasta empaquetar Plex.
7. **SSE/audio en capturas**: abelian avisos aleatorios; abortar `/events` y silenciar audio (`muted` por defecto en fixture o `localStorage` preset).

**Orden sugerido**
1. **Cimientos sin riesgo**: empaquetar Plex (fontsource), clases `.sev`/badge, `role=note/status` donde la maqueta los pide; no tocan tests.
2. **Cabecera**: logo TM + subtítulo, nav Vistas real (`Monitoreo=/`, `Histórico=/???`, `Analítica`, `Modo muro`, `Administración` con `aria-current`), usuario con avatar/turno, `Exportar Excel` visible según sesión. **Actualizar tests a la vez** (tab-order + nombres).
3. **Consola 3 columnas** (el grueso): componer cola+detalle+contexto reutilizando `List`/`Detail`/stores del §2; chips con conteos, antigüedad y dueño por fila, badges Simulación/Condición cerrada.
4. **Cierre guiado** como `role=dialog` + **«Consultar en Tive»** (requiere endpoint vivo de Tive en front: hoy inexistente) + atajos J/K/A/C//.
5. **Modo muro** `/muro` (público, reloj MX, pines por severidad, tira de eventos) + capturas 1920×1080.
6. **Login página dedicada** con los 4 estados + **Auditoría en Admin** (la API ya la registra) + toggle de tema.
7. **Screenshots** por área tras cada paso (§4), empezando por consola y analítica.
