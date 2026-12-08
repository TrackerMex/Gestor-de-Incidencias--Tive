# review: ui-console
Fecha: 2026-12-08
Veredicto: RECHAZADO

## Checklist C2 — Estado coherente
- [x] Solo 1 feature `in_progress` (`ui-console` id 16 en `feature_list.json`)
- [x] `progress/current.md` actualizado

## Checklist C3 — Arquitectura y alcance
- [x] Solo cambió `apps/web/` (+ `pnpm-lock.yaml`, `specs/`, `progress/`, `STATUS.md`, `feature_list.json`), sin cambios en `apps/api/`
- [ ] `svelte-check` sin warnings: queda 1 warning (`Unused CSS selector ".admin-cols nav a small"` en `Admin.svelte`)

## Checklist C4 — TDD
- [x] Cada `R1`–`R12` tiene al menos un test que lo nombra (`ui-console.spec.ts::R1/R2/R3/R4/R7`, `ui-theme.spec.ts::R5/R6`, `shortcuts.test.ts::R7`, `ui-responsive.spec.ts::R8`, `ui-paginas.spec.ts::R9`, `ui-login.spec.ts::R10`, `ui-a11y.spec.ts::R12`)

## Checklist C5 — Trazabilidad
- [x] `specs/ui-console/traceability.md` sin filas `"pendiente"`

## Checklist C6 — Spec aprobada
- [x] `specs/ui-console/requirements.md` con `status: approved` y `- [x] Aprobado por humano (fecha: 2026-12-08)`

## Checklist C7 — Sin código huérfano
- [x] `apps/web/src/pages/List.svelte` eliminado al unificarse en `Console.svelte`

---

## Tabla R-id → evidencia

| R-id | Evidencia en tests y código | Estado |
|---|---|---|
| R1 | `ui-console.spec.ts::R1` + `App.svelte` + `KpiStrip.svelte` | Parcial: cabecera se desborda en `/login`; KPI `3 h 00 m` parte en 2 líneas; pie fuera de vista en captura `main-*.png` |
| R2 | `ui-console.spec.ts::R2` + `Console.svelte` | Parcial: mantiene 2 filas de chips + `Filtros avanzados` sin `Mías` ni conteos; fila resuelta duplica `Resuelta Resuelta` |
| R3 | `ui-console.spec.ts::R3` + `Detail.svelte` + `ContextPanel.svelte` | Parcial: conserva `<dl>` cruda bajo el detalle y `Volver al listado` visible en escritorio; `3 h 00 m` parte en 2 líneas |
| R4 | `ui-console.spec.ts::R4` + `App.svelte` + `Console.svelte` | Cubierto en tests |
| R5 | `ui-theme.spec.ts::R5` + `@fontsource/ibm-plex-*` | Cubierto en tests |
| R6 | `ui-theme.spec.ts::R6` + `theme.svelte.ts` | Cubierto en tests |
| R7 | `ui-console.spec.ts::R7` + `shortcuts.test.ts::R7` | Cubierto en tests (con reintento `requestAnimationFrame`) |
| R8 | `ui-responsive.spec.ts::R8` + `app.css` | Cubierto en tests |
| R9 | `ui-paginas.spec.ts::R9` + `Analytics.svelte` + `Admin.svelte` | **No cumple visualmente**: `Analytics` muestra `267 %`/`133 %` y KPIs aplastados; `Admin` muestra todas las secciones en texto plano sin tablas/tarjetas |
| R10 | `ui-login.spec.ts::R10` + `Login.svelte` | Parcial: mensaje de error dice `Credenciales inválidas.` en vez de `Correo o contraseña incorrectos.` (R10) y cabecera desborda en `/login` |
| R11 | `./init.sh` (95 Playwright, 164 API integración, 4 root) | Verde en ejecución; sin cambios en `apps/api/` |
| R12 | `ui-a11y.spec.ts::R12` + 10 capturas en `apps/web/tests/screenshots/` | Capturas generadas, pero la comparación visual contra `docs/design/maqueta/*.dc.html` falla en puntos críticos |

---

## Tabla captura → tablero → diferencias

| Captura | Tablero maqueta | Diferencias observadas |
|---|---|---|
| `main-oscuro.png` | `Main.dc.html` (oscuro) | 1) KPI `Más antigua sin atender` y tarjeta `Tiempo sin cerrar` parten `3 h 00 m` en dos líneas (`3 h 00` / `m`). 2) Cola con 2 filas de chips (`Todos/Abiertas/En progreso/Resueltas` + `Historial completo/Críticas/Sin atender/Simulaciones`) + `Filtros avanzados`, sin chip `Mías` ni conteos. 3) 3ª fila duplica `Resuelta Resuelta · Pendiente de revisión` y muestra fecha `2026-12-08` al final. 4) Botón `Volver al listado` visible arriba del detalle a 1440 px. 5) Lista `<dl>` cruda (`Estado / Apertura / Dispositivo / Envío`) debajo de Protocolo/Observaciones. 6) Pie de página no visible en la captura. |
| `main-claro.png` | `Main.dc.html` (claro) | Mismas 6 diferencias que `main-oscuro.png` en tema claro. |
| `analitica-oscuro.png` | `Analitica.dc.html` (oscuro) | 1) **Bug de cálculo**: `Distribución por severidad` muestra `Crítica: 267 %`, `Relevante: 133 %`, `Ordinaria: 00 %`. 2) **KPIs aplastados en 1 línea**: valor y nota pegados sin espacio (`Total: 3Incidencias en el periodo`, `20 minMeta: 5 min`, `0 %Resueltas...`, `03 o más...`) en vez de tarjetas verticales. 3) `Incidencias por tipo` y `Evolución por hora` duplican gráfica/barras + tabla debajo, desalineando la grilla y cortando `Dispositivos reincidentes` y el pie. |
| `analitica-claro.png` | `Analitica.dc.html` (claro) | Mismas diferencias que `analitica-oscuro.png` en tema claro. |
| `admin-oscuro.png` | `Admin.dc.html` (oscuro) | 1) Muestra `Volver al listado` suelto arriba a la izquierda. 2) Renderiza las 3 secciones apiladas a la vez en lugar de mostrar la sección activa de la barra lateral. 3) `Usuarios y roles` solo muestra `Usuarios: 2` sin tarjetas de rol ni tabla. 4) `Catálogo de severidad` es una lista de botones redondeados en texto corrido en vez de una tabla en panel. 5) `Conciliación con Tive` es texto plano sin las 2 tarjetas de `Admin.dc.html`. |
| `admin-claro.png` | `Admin.dc.html` (claro) | Mismas diferencias que `admin-oscuro.png` en tema claro. |
| `login-normal.png` | `Login.dc.html` (normal) | Tarjeta de login fiel a la maqueta, pero la cabecera compartida se desborda por la derecha (el botón `Iniciar sesión` queda cortado y `Modo muro` roza con el webhook). |
| `login-error.png` | `Login.dc.html` (error) | Mismo desborde en cabecera; además el mensaje dice `Credenciales inválidas.` en lugar de `Correo o contraseña incorrectos.` (R10). |
| `login-expirada.png` | `Login.dc.html` (expirada) | Mismo desborde en cabecera; tarjeta y aviso `--rel` correctos. |
| `login-enviando.png` | `Login.dc.html` (enviando) | Mismo desborde en cabecera; botón `Verificando...` correcto. |

---

## Evaluación de desviaciones justificadas (C, D, E, F)

- **C (dos filas de chips + Filtros avanzados sin conteos)**: **No aceptable**. Deja la cola de `Monitoreo` sobrecargada respecto a `Main.dc.html` y sin el chip `Mías` ni conteos. Los tests de filtros completos (`dashboard-filters`, `r11-states`) deben ejercerse sobre `Histórico` (`/history`) manteniendo intactas sus aserciones de negocio, mientras `Monitoreo` (`/`) muestra la fila única de chips de `Main.dc.html` (`Todas`, `Críticas`, `Sin atender`, `Mías`, `Simulaciones`).
- **D (`Volver al listado` visible en escritorio)**: **No aceptable**. En `>= 1280 px` rompe `Main.dc.html` y además aparece suelto en `Admin`. Debe ocultarse en escritorio (`>= 1280 px`) y ajustar los tests de escritorio (`r1-spa`, `r12-keyboard`, `ui-console`) para usar la navegación de cabecera (`Monitoreo`) en desktop y `Volver` bajo `1280 px`.
- **E (lista `<dl>` cruda debajo del detalle)**: **No aceptable**. Repite datos ya visibles en la cabecera y tarjetas del detalle; debe eliminarse ajustando el selector en `r8-detail` para comprobar `Envío ship-map` en el detalle sin perder su intención.
- **F (fila de la cola)**: **Parcialmente no aceptable**. Debe corregirse el duplicado `Resuelta Resuelta · Pendiente de revisión` y quitar la fecha suelta `2026-12-08` al final de la fila (ajustando `r7-list` para verificar la fecha MX en la cabecera/tarjeta de recepción del detalle o en `Histórico`).

---

## Correcciones obligatorias

1. **Analítica (`Analytics.svelte`)**:
   - Corregir el cálculo de porcentajes en `Distribución por severidad` (no puede superar `100 %`; actualmente muestra `267 %` y `133 %`).
   - Maquetar las 4 tarjetas KPI en vertical (etiqueta 12 px `--muted` arriba, valor 28 px mono en medio, nota 12 px abajo) según `Analitica.dc.html`.
   - Evitar duplicar gráfica + tabla en `Incidencias por tipo` y `Evolución por hora` (mantener la tabla accesible sin romper la composición de la maqueta ni cortar `Dispositivos reincidentes` y el pie).
2. **Administración (`Admin.svelte`)**:
   - Mostrar únicamente la sección activa seleccionada en la navegación lateral (`Usuarios y roles`, `Catálogo de severidad`, `Conciliación con Tive`), quitar `Volver al listado` en escritorio y maquetar tablas/tarjetas con paneles y bordes iguales a `Admin.dc.html`.
   - Eliminar el warning de `svelte-check` (`Unused CSS selector ".admin-cols nav a small"`).
3. **Cabecera y Login (`App.svelte`, `app.css`, `Login.svelte`)**:
   - Corregir el desborde horizontal de la cabecera en `/login` (evitar que `Iniciar sesión` se corte a la derecha y que `Modo muro` choque con la píldora del webhook).
   - En `Login.svelte` / `auth.svelte.ts`, mostrar el texto exacto de R10 y `Login.dc.html`: `Correo o contraseña incorrectos.` en estado de error.
4. **Consola (`Console.svelte`, `KpiStrip.svelte`, `Detail.svelte`) y ajuste de selectores en tests**:
   - Evitar el salto de línea en `3 h 00 m` (`white-space: nowrap`) en KPI y tarjeta `Tiempo sin cerrar`.
   - Aplicar las correcciones de los puntos **C**, **D**, **E** y **F** (una sola fila de chips en `Monitoreo` con `Todas`, `Críticas`, `Sin atender`, `Mías`, `Simulaciones` y conteos; filtros avanzados/estado en `Histórico`; ocultar `Volver al listado` en `>= 1280 px`; eliminar la `<dl>` cruda bajo el detalle; corregir `Resuelta Resuelta` y quitar la fecha suelta al final de la fila), actualizando únicamente los selectores afectados en `r1-spa`, `r7-list`, `r8-detail`, `r11-states`, `r12-keyboard`, `dashboard-filters` y `dashboard-a11y` sin relajar aserciones de negocio.
   - Asegurar que el `<footer>` sea visible y legible en las capturas de `Main` y regenerar todas las capturas en `apps/web/tests/screenshots/`.

---

## Output de ./init.sh
```
Comando: ./init.sh (sin argumentos, en .worktrees/impl-ui-console/)
Código de salida: 0 (Duration: 4m30s)
Tests: ✅ Tests pasados (264 s)
  - apps/api integration: 164/164 pass (suites 78, fail 0, skipped 0)
  - root integration: 4/4 pass (suites 2, fail 0, skipped 0)
  - Playwright E2E: 95 passed (3.7m)
Typecheck: ✅ Typecheck sin errores (tsc --noEmit + svelte-check found 0 errors and 1 warning in 1 file)
```
