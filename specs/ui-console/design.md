---
feature: "ui-console"
status: draft
tags: [harness, spec]
---

# Diseño — [[ui-console]]

> Ver [[requirements]] para los requisitos que este diseño implementa y
> [[../../docs/architecture|architecture]] para las reglas de capas del proyecto.

## Decisiones técnicas

- **Solo `apps/web/` (R11)**: no se modifica `apps/api/`. Todos los datos provienen de los endpoints existentes (`GET /api/incidents`, `GET /api/incidents/kpis`, `GET /api/incidents/:id`, `GET /api/incidents/:id/telemetry`, `GET /api/incidents/:id/operations`, `GET /api/incidents/export`, `GET /api/analytics`, `GET /api/stream`, `GET/POST /api/auth/*`, `GET/PATCH/POST /api/admin/*`).
- **Sistema de diseño unificado en `apps/web/src/app.css` (R5, R6)**: definir variables CSS para `.t-oscuro` (`[data-theme="dark"]`, por defecto) y `.t-claro` (`[data-theme="light"]`), clases `.sev`, `.sev-CRITICA`, `.sev-RELEVANTE`, `.sev-ORDINARIA`, `.age-late`, `.own-free`, `.own-taken`, `.chip`, `kbd`, y carga local de `IBM Plex Sans` e `IBM Plex Mono` mediante `@fontsource/ibm-plex-sans` y `@fontsource/ibm-plex-mono` (sin depender de red externa).
- **Estado de tema persistente (`apps/web/src/lib/theme.svelte.ts`) (R6)**: almacena `'dark' | 'light'` en `localStorage` (clave p. ej. `tive.theme`), sincroniza `document.documentElement.dataset.theme` al arrancar y al conmutar.
- **Shell de aplicación (`apps/web/src/App.svelte`) (R1, R4, R9, R10)**:
  - Cabecera compartida en `Monitoreo`, `Histórico`, `Analítica` y `Administración` con navegación (`Monitoreo`, `Histórico`, `Analítica`, `Modo muro`, y `Administración` solo para `admin`), `WebhookIndicator`, selector de voz (`#13`), botón `Actualizar`, conmutador de tema y estado de sesión.
  - Enrutamiento SPA con `history.pushState`/`popstate`: `/` (consola en modo monitoreo), `/?view=...` o `/history` (Histórico con filtros combinables de #14), `/incidents/:id` (consola con `:id` preseleccionada — deep link R4), `/analytics` (Analítica), `/admin` (Administración) y `/login` (pantalla de Login).
  - Pie compartido de la consola (`En vivo (SSE) · último evento HH:MM:SS · hora de México`, modo de voz activo y leyenda de atajos `J`/`K`/`A`/`C`/`/`).
- **Consola de operación (`apps/web/src/pages/Console.svelte` + subcomponentes) (R1, R2, R3, R4, R7, R8)**:
  - Franja de 6 KPIs (`Abiertas`, `Críticas` + `sin atender`, `Relevantes`, `Ordinarias`, `Más antigua sin atender` contra meta, `Cerradas en el turno`).
  - Layout CSS Grid / Flexbox de 3 columnas a `>= 1280 px` (`~380 px` Cola, `1fr` Detalle, `~360 px` Contexto) y apilado vertical por debajo de `1280 px` sin scroll horizontal hasta `360 px`.
  - **Cola**: búsqueda debounced, chips de vista (`Todas`, `Críticas`, `Sin atender`, `Mías`, `Simulaciones`), selección de fila con `aria-pressed` y foco/scroll sincronizado con `J`/`K`.
  - **Detalle**: reutiliza la lógica de carga/acciones de `Detail.svelte` (tarjetas de lectura, tiempo sin cerrar, estado en Tive, ubicación, checklist de protocolo de #12, observaciones y acciones `Atender` y `Resolver incidencia` (sin `Consultar en Tive`: no hay endpoint) condicionadas a `session.user !== null`).
  - **Contexto**: mapa Leaflet con teselas OSM (`https://tile.openstreetmap.org/{z}/{x}/{y}.png`), atribución visible `© OpenStreetMap`, marcador pulsante SVG/CSS según severidad y `Bitácora` cronológica (sin datos privados si no hay sesión).
  - **Atajos de teclado**: listener global en `Console.svelte` que ignora eventos cuando `target` es `INPUT`, `TEXTAREA`, `SELECT` o `isContentEditable`; `j`/`k` navegan la cola, `/` enfoca el buscador, `a` dispara `Atender` y `c` abre el panel/acción de resolver.
- **Vistas hermanas (`Analytics.svelte`, `Admin.svelte`, `Login.svelte`) (R9, R10)**:
  - `Analytics.svelte`: alineada con `Analitica.dc.html` manteniendo los contratos de #15 (`getAnalytics`).
  - `Admin.svelte`: alineada con `Admin.dc.html` con barra lateral de 3 secciones (`Usuarios y roles`, `Catálogo de severidad`, `Conciliación con Tive`; `Auditoría` queda fuera: no hay endpoint de lectura), manteniendo los contratos de #9, #12 y #7.
  - `Login.svelte`: alineada con `Login.dc.html` con estados `normal`, `error`, `expired` (`role="status"` cuando `401` cerró sesión) y `submitting` (`Verificando…`).
- **Accesibilidad y capturas Playwright (R11, R12)**:
  - Instalar `@axe-core/playwright` en `apps/web` como `devDependency` para verificar `0` violaciones `serious`/`critical` en consola, analítica, administración y login.
  - Guardar capturas deterministas en `apps/web/tests/screenshots/` (con `animations: 'disabled'` y reloj/datos fijos de prueba sin nombres reales de personas) para inspección del reviewer contra `docs/design/maqueta/*.dc.html`.

## Archivos afectados

- `apps/web/package.json` — añadir `@fontsource/ibm-plex-sans`, `@fontsource/ibm-plex-mono` y `@axe-core/playwright` (infrastructure / build)
- `apps/web/index.html` — atributos base y título (infrastructure)
- `apps/web/src/app.css` — tokens de tema oscuro/claro, tipografía IBM Plex, utilidades `.sev` y foco visible (infrastructure / UI)
- `apps/web/src/lib/theme.svelte.ts` — estado y persistencia del tema oscuro/claro (application / UI state)
- `apps/web/src/lib/auth.svelte.ts` — estado de sesión expirada para `Login.dc.html` y retorno tras login (application / UI state)
- `apps/web/src/lib/shortcuts.ts` — lógica pura de resolución de atajos `J`/`K`/`A`/`C`/`/` (domain / pure helper)
- `apps/web/src/App.svelte` — cabecera, pie, navegación SPA y deep link `/incidents/:id` (infrastructure / UI)
- `apps/web/src/components/Header.svelte` — cabecera común de la maqueta (infrastructure / UI)
- `apps/web/src/components/KpiStrip.svelte` — franja de 6 KPIs (infrastructure / UI)
- `apps/web/src/pages/Console.svelte` (y reemplazo/refactor de `List.svelte` / `Detail.svelte` según corresponda) — consola 3 columnas + vista Histórico (infrastructure / UI)
- `apps/web/src/pages/Analytics.svelte` — alineación visual con `Analitica.dc.html` (infrastructure / UI)
- `apps/web/src/pages/Admin.svelte` — alineación visual con `Admin.dc.html` (infrastructure / UI)
- `apps/web/src/pages/Login.svelte` — pantalla de login con 4 estados según `Login.dc.html` (infrastructure / UI)
- `apps/web/tests/*.spec.ts` — nuevos tests `ui-console*.spec.ts` (capturas + axe + atajos + tema + deep link + responsive) y actualización de selectores en tests E2E existentes si aplica (tests)

## Alternativas descartadas

- **Cargar IBM Plex solo desde Google Fonts (`fonts.googleapis.com`)**: descartado porque los tests E2E y el entorno sandbox/offline no tienen acceso garantizado a red externa, provocando fallos al verificar `document.fonts`.
- **Modificar `apps/api/` para agregar campos de UI**: descartado por restricción explícita del producto; la UI se construye sobre los DTOs existentes.
- **Mantener lista y detalle en pantallas separadas en escritorio**: descartado porque el objetivo central de `#16` es la consola de operación en una sola pantalla (`Main.dc.html`), conservando `/incidents/:id` como deep link que selecciona la incidencia en la consola.
