---
feature: "ui-console"
status: draft
tags: [harness, spec]
---

# Requisitos — [[ui-console]]

> Feature #16 · issue TIV-16 · prioridad P1.
> Notación EARS. Cada requisito tiene id único R<n>, inmutable una vez aprobado.
> Ver [[design]] para las decisiones técnicas, [[../../docs/architecture|architecture]]
> para las reglas de arquitectura, [[../../docs/design/maqueta|maqueta]] (`Main.dc.html`,
> `Analitica.dc.html`, `Admin.dc.html`, `Login.dc.html`) para la referencia visual,
> y las specs aprobadas (#9 `auth-roles`, #10 `alert-status-sync`, #11 `web-dashboard`,
> #12 `alert-catalog`, #13 `audible-alerts`, #14 `dashboard-filters`, #15 `analytics`).

Criterios de aceptación de `feature_list.json` → requisitos:

| Criterio | Requisitos |
|---|---|
| La consola reproduce la composición de `Main.dc.html` (KPIs, cola, detalle, mapa y bitácora en una pantalla) | R1, R2, R3, R4, R8 |
| Cabecera y pie como la maqueta; IBM Plex cargada; tema oscuro y claro conmutables y persistentes | R1, R5, R6 |
| Atajos `J`/`K`, `A`, `C` y `/` funcionan | R7 |
| Analítica, Administración e Iniciar sesión usan el mismo estilo | R9, R10 |
| Capturas de Playwright de cada pantalla comparadas con la maqueta y aprobadas por el reviewer | R11, R12 |

## Requisitos funcionales

### Consola de operación en una pantalla (`Main.dc.html`)

- **R1**: WHEN un visitante (con o sin sesión) abre `/` en escritorio (`>= 1280 px`), THE SYSTEM SHALL mostrar la consola de operación de una pantalla según `Main.dc.html`:
  - **Cabecera**: emblema `TM`, título `Gestor de Incidencias` / `TRACKER MÉXICO GPS`, navegación de vistas (`Monitoreo`, `Histórico`, `Analítica`, `Modo muro` y, solo con rol `admin`, `Administración`), indicador del webhook (`Webhook Tive en línea · último evento hace N s` o estado degradado), selector de voz de #13 (`Críticas y relevantes`, `Solo críticas`, `Todas`, `Silenciada` + activación por gesto), botón `Actualizar`, conmutador de tema, y bloque de sesión (`Exportar Excel` + usuario con iniciales y `rol` + `Salir` (sin «turno»: no existe ese dato) con sesión; `Vista pública · solo lectura` + `Iniciar sesión` sin sesión).
  - **Franja de 6 KPIs**: `Abiertas`, `Críticas` (con conteo `sin atender`), `Relevantes`, `Ordinarias`, `Más antigua sin atender` (comparada contra la meta de #12) y `Cerradas en el turno` (`resolvedInShiftCount`, turno desde `00:00 America/Mexico_City`).
  - **Pie**: estado `En vivo (SSE) · último evento HH:MM:SS · hora de México` (o `Reconectando…`), modo de voz activo y leyenda de atajos (`J`/`K` navegar, `A` atender, `C` resolver, `/` buscar).
  Verificable con tests Playwright con y sin sesión.

- **R2**: WHEN el visitante usa la **Cola de atención** (~`380 px` en escritorio) o la vista `Histórico`, THE SYSTEM SHALL ofrecer búsqueda de texto (`Rastreador, envío, ID o ubicación`), chips de vistas guardadas (`Todas`, `Críticas`, `Sin atender`, `Mías`, `Simulaciones`), lista de filas con severidad, ID, antigüedad, evento, `dispositivo · envío · tipo`, estado (`Sin atender`, `En progreso · <persona>`, `Resuelta`) y etiquetas `Simulación` y `Condición cerrada`, resaltando la fila seleccionada; y en `Histórico` SHALL exponer los filtros combinables y paginación por cursor de #14. Verificable con tests Playwright.

- **R3**: WHEN una incidencia está seleccionada en la consola, THE SYSTEM SHALL mostrar en el **Detalle** y en la columna de **Contexto** (~`360 px` en escritorio):
  - **Detalle**: severidad, ID, estado, título, `dispositivo · envío · hora de recepción` en `America/Mexico_City`; acciones `Atender` y `Resolver incidencia` **solo con sesión** (y aviso `Inicia sesión para atender o resolver.` sin sesión); el botón `Consultar en Tive` de la maqueta NO se muestra porque la API no ofrece hoy una consulta en vivo a Tive para el front (ver Fuera de alcance); tarjetas `Lectura de la alerta`, `Tiempo sin cerrar` (con indicador de meta de #12) y `Estado en Tive`; `Ubicación` legible; `Protocolo` interactivo de #12 con barra de progreso; y `Observaciones del operador` con formulario solo con sesión (aviso `Las observaciones requieren iniciar sesión.` sin sesión).
  - **Contexto**: mapa Leaflet con teselas OpenStreetMap, atribución visible `© OpenStreetMap`, coordenadas y pin pulsante del color de severidad; y `Bitácora` en línea de tiempo (omitiendo autores y notas privadas cuando no hay sesión).
  Verificable con tests Playwright con y sin sesión.

- **R4**: WHEN un visitante accede directamente por URL a `/incidents/:id` (deep link), THE SYSTEM SHALL abrir la consola de operación con la incidencia `:id` seleccionada en la cola (o cargada vía `GET /api/dashboard/incidents/:id` si no figura en el lote inicial de la cola) y mostrar su detalle, mapa y bitácora; IF `:id` no existe, THEN THE SYSTEM SHALL mostrar un estado legible de incidencia no encontrada sin romper la consola. Verificable con test Playwright de navegación directa a `/incidents/:id`.

### Tipografía, tema, atajos y responsividad

- **R5**: WHEN cualquier pantalla de `apps/web` termina de cargar, THE SYSTEM SHALL tener cargadas las familias tipográficas `IBM Plex Sans` (400/500/600/700) e `IBM Plex Mono` (400/500/600) en `document.fonts` y aplicar los tokens de color, radios (`6 px` controles, `8 px` paneles, `4 px` etiquetas) y escala tipográfica (`14 px` base, `26 px` KPIs en mono) definidos en `docs/design/maqueta.md`. Verificable en Playwright inspeccionando `document.fonts` y estilos computados.

- **R6**: WHEN el visitante activa el conmutador de tema en la cabecera, THE SYSTEM SHALL alternar entre tema oscuro (`data-theme="dark"`, valor por defecto) y tema claro (`data-theme="light"`) aplicando los tokens correspondientes, y SHALL persistir la elección en `localStorage` entre recargas de página. Verificable con test Playwright verificando `data-theme`, colores computados y persistencia tras `page.reload()`.

- **R7**: WHEN el foco no está dentro de un campo editable (`input`, `textarea`, `select`) en la consola de operación, THE SYSTEM SHALL ejecutar los atajos: `J` selecciona la siguiente incidencia de la cola, `K` selecciona la anterior, `/` enfoca el buscador de la cola, `A` ejecuta `Atender` si hay sesión y la incidencia está abierta, y `C` abre/enfoca el flujo de `Resolver incidencia` si hay sesión y la incidencia no está resuelta. Verificable con test Playwright usando `page.keyboard.press()`.

- **R8**: WHILE el viewport tiene un ancho menor a `1280 px` (hasta `360 px`), THE SYSTEM SHALL apilar verticalmente los paneles de la consola (`KPIs → Cola → Detalle → Contexto`) manteniendo todas las funciones operables sin desplazamiento horizontal (`scrollWidth <= clientWidth + 1`). Verificable con tests Playwright a `1024 px` y `360 px`.

### Consistencia visual en Analítica, Administración e Iniciar sesión

- **R9**: WHEN el visitante abre `Analítica` (`/analytics`) o un administrador abre `Administración` (`/admin`), THE SYSTEM SHALL renderizar ambas vistas con la misma cabecera, tokens de tema e IBM Plex que `Main.dc.html`:
  - `Analítica` sigue `Analitica.dc.html` (selector `Hoy`/`7 días`/`30 días` + rango libre `Desde`/`Hasta`, 4 KPIs con «sin datos» si `null`, paneles `Incidencias por tipo`, `Evolución por hora` con etiqueta `Hora de México`, `Distribución por severidad`, `Top 10 dispositivos`, `Dispositivos reincidentes` y pie público).
  - `Administración` sigue `Admin.dc.html` (navegación lateral con `Usuarios y roles`, `Catálogo de severidad` y `Conciliación con Tive`, manteniendo intactas todas las operaciones de #9, #12 y #7).
  Verificable con tests Playwright de #15, #9, #12 y #7.

- **R10**: WHEN un visitante abre `Iniciar sesión` (pulsando `Iniciar sesión`, ante un `401` por sesión expirada o navegando a `/login`), THE SYSTEM SHALL presentar la vista de `Login.dc.html` con los tokens del tema activo y sus 4 estados: `normal`, `error` (`Correo o contraseña incorrectos.` con bordes `--crit`), `sesión expirada` (`Tu sesión expiró. Vuelve a iniciar sesión para continuar.` en `role="status"` con `--rel`) y `enviando` (botón `Verificando…` deshabilitado), junto con la tarjeta «No necesitas sesión para ver el tablero» y el enlace de retorno al tablero público. Verificable con test Playwright cubriendo los 4 estados.

### Restricciones, no regresión, accesibilidad y evidencia visual

- **R11**: THE SYSTEM SHALL implementar los requisitos R1–R10 modificando únicamente `apps/web/` (sin cambios en `apps/api/` ni en reglas de negocio), sin usar `{@html`, formateando todas las fechas en `America/Mexico_City`, sin nombres de personas reales en datos de prueba o fixtures, ocultando controles/datos exclusivos de sesión cuando no haya sesión, y manteniendo en verde todas las pruebas E2E existentes de #9–#15 (actualizando únicamente selectores cuando el nuevo layout los reemplace, sin relajar aserciones). Verificable con `./init.sh`.

- **R12**: WHEN se ejecutan las pruebas de Playwright de `ui-console`, THE SYSTEM SHALL verificar accesibilidad automatizada (`axe` sin violaciones `serious` ni `critical`, foco visible y roles ARIA) y generar capturas deterministas en el repositorio de cada pantalla (`Main` oscuro y claro, `Analitica` oscuro y claro, `Admin` oscuro y claro, `Login` en estados normal/error/expirada/enviando) para que el reviewer las compare contra `docs/design/maqueta/*.dc.html`. Verificable con tests Playwright + inspección visual de las capturas.

## Fuera de alcance

- Cambios en `apps/api/`, endpoints HTTP, esquema SQL o reglas de negocio.
- Vista móvil dedicada (`Movil.dc.html`) y cierre guiado completo (`CierreGuiado.dc.html`), que pertenecen a la feature `#17`.
- Modo muro (`VideoWall.dc.html`), que pertenece a la feature `#17`.
- Sección `Auditoría` de Administración y botón `Consultar en Tive`: la API no tiene hoy endpoint de lectura de `audit_log` ni de consulta en vivo a Tive para el front. Quedan para una feature aparte con cambios de API.
- Confirmación de campos reales del webhook en producción (`#4 webhook-live-test`).

## Preguntas para el humano

1. **Enlace «Modo muro» en la cabecera (`Main.dc.html`)**: `#17` aún no está implementada, pero `Main.dc.html` muestra «Modo muro» en la barra de navegación. ¿Prefieres que el enlace apunte a `/wall` mostrando un aviso limpio («Modo muro disponible en #17 · Volver a Monitoreo») o que quede deshabilitado hasta `#17`?
   - **Recomendación**: mostrar el enlace en la cabecera apuntando a `/wall` con un estado claro «Próximamente (#17) · Volver a Monitoreo», para respetar la composición de `Main.dc.html` sin enlaces rotos.
2. **Carga de fuentes IBM Plex Sans / Mono**:
   - **Recomendación**: empaquetar `@fontsource/ibm-plex-sans` y `@fontsource/ibm-plex-mono` en `apps/web` para garantizar carga real en `document.fonts` sin depender de Google Fonts ni acceso a internet en CI/sandbox.
3. **Ruta `/login` frente al modal actual**:
   - **Recomendación**: exponer `/login` como pantalla completa según `Login.dc.html` (al pulsar `Iniciar sesión` o al recibir `401` por sesión expirada) conservando la ruta de origen para volver tras autenticarse.

## Aprobación

- [ ] Aprobado por humano (fecha: ____-__-__) ← usar YYYY-MM-DD; gate obligatorio antes de implementar
