# review: ui-extensions (#17, TIV-17)
Fecha: 2026-12-08
Rama: `TIV-17-ui-extensions` (HEAD revisado `2848ceb`)
Veredicto: APROBADO

> Implementación completa de Modo muro (`Wall.svelte`), Cierre guiado (`GuidedCloseDialog.svelte`) y Guardia móvil (`GuardMobile.svelte`) integrada sobre `#16`. Las 6 capturas en oscuro y claro reproducen fielmente `VideoWall.dc.html`, `CierreGuiado.dc.html` y `Movil.dc.html`; los ajustes en tests existentes (`ops-actions.spec.ts`, `r12-keyboard.spec.ts`, `ui-console.spec.ts`, `ui-responsive.spec.ts`, `dashboard-a11y.spec.ts`) conservan intactas todas las aserciones de negocio y BD.

---

## Tabla R-id → evidencia

| R-id | Evidencia verificada | Estado |
|---|---|---|
| R1 | `ui-extensions.spec.ts::R1 R5 R6 R14 R15 R16` (`Wall.svelte` pública a 1920 × 1080 sin scroll ni controles operativos/voz/atajos, enlaces `/muro` y `/wall`) | Cumplido |
| R2 | `ui-extensions.test.ts::R2 R3` (reloj 24 h y fecha civil en `America/Mexico_City` con «Hora de México» sin peticiones por segundo) | Cumplido |
| R3 | `ui-extensions.test.ts::R2 R3` (5 KPIs en orden exacto desde #14: `Críticas sin atender`, `Abiertas`, `Relevantes`, `Más antigua sin atender`, `Resueltas en el turno`) | Cumplido |
| R4 | `ui-extensions.test.ts::R4 R11` + `OpenAlertsMap.svelte` (pines `open` + `in_progress`, leyenda, OSM `© OpenStreetMap contributors`, lista de críticas sin operador) | Cumplido |
| R5 | `ui-extensions.test.ts::R5` (cinta pública de 3 eventos con altas, cambios de condición y simulaciones etiquetadas, sin notas/operadores) | Cumplido |
| R6 | `ui-extensions.test.ts::R6` + `ui-extensions.spec.ts::R1 R5 R6` (refresco vía SSE compartido, señalización de reconexión, fallo aislado de teselas) | Cumplido |
| R7 | `ui-extensions.test.ts::R7 R8 R13` + `ui-extensions.spec.ts::R7 R8 R10` + `ops-actions.spec.ts` (`GuidedCloseDialog.svelte` solo con sesión, botón y atajo `C`) | Cumplido |
| R8 | `ui-extensions.test.ts::R7 R8 R13` + `ui-extensions.spec.ts::R7 R8 R10` (protocolo #12 con aviso de pasos pendientes sin bloquear, «Resuelta con el responsable» preseleccionada, 4 opciones, notas obligatorias) | Cumplido |
| R9 | `ui-extensions.test.ts::R9` + `ops-actions.spec.ts` (acción #10 con clave de idempotencia estable en reintento, refresco y conservación de borrador ante conflicto) | Cumplido |
| R10 | `ui-extensions.test.ts::R10` + `ui-extensions.spec.ts::R7 R8 R10` (foco modal, trampa Tab/Mayús+Tab, cierre con `Cancelar`/Escape y retorno de foco) | Cumplido |
| R11 | `ui-extensions.test.ts::R4 R11` + `ui-extensions.spec.ts::R11 R12 R13` (`GuardMobile.svelte` <= 480 px, aviso de críticas, botones >= 44 × 44 px, sin scroll horizontal) | Cumplido |
| R12 | `ui-extensions.test.ts::R11 R12` + `r12-keyboard.spec.ts` (4 pestañas Alertas/Mapa/Histórico/Turno, Histórico abre en resueltas y conserva filtros #14) | Cumplido |
| R13 | `ui-extensions.test.ts::R12 R13` + `ui-extensions.spec.ts::R11 R12 R13` (datos públicos sin sesión; acciones/Excel exigen sesión; sin «Consultar en Tive» en #17) | Cumplido |
| R14 | `ui-extensions.spec.ts::R14` (axe sin violaciones `serious`/`critical` en las 3 pantallas en oscuro y claro, teclado y foco visible) | Cumplido |
| R15 | `ui-extensions.spec.ts::R15` + 6 capturas en `apps/web/tests/screenshots/` (`muro-*`, `cierre-guiado-*`, `guardia-*`) | Cumplido |
| R16 | Suites E2E existentes verdes sin relajar aserciones + `pnpm typecheck` limpio + cambios acotados a `apps/web` (+ `progress/specs`) | Cumplido |

---

## Tabla captura → tablero → diferencias

| Captura | Tablero maqueta | Diferencias observadas |
|---|---|---|
| `muro-oscuro.png` | `VideoWall.dc.html` (oscuro, 1920 × 1080) | Fiel a la maqueta: cabecera con `TM`, `Centro de monitoreo`, píldora `Webhook Tive en línea`, reloj `09:59:49`, 5 KPIs en orden, mapa con leyenda y `© OpenStreetMap contributors`, columna `Críticas abiertas` y cinta `Últimos eventos` de 3 eventos (incluye `Simulación` y `Condición cerrada`). |
| `muro-claro.png` | `VideoWall.dc.html` (claro, 1920 × 1080) | Fiel a la maqueta en tema claro. |
| `cierre-guiado-oscuro.png` | `CierreGuiado.dc.html` (oscuro) | Fiel a la maqueta: modal `Resolver incidencia` con resumen, `1 · Protocolo` (2 de 3 pasos + aviso de paso pendiente), `2 · Resultado de la atención` (`Resuelta con el responsable` preseleccionada + 4 opciones), `3 · Notas de cierre (obligatorias)` y acciones al pie. |
| `cierre-guiado-claro.png` | `CierreGuiado.dc.html` (claro) | Fiel a la maqueta en tema claro. |
| `guardia-oscuro.png` | `Movil.dc.html` (oscuro, 390 × 844) | Fiel a la maqueta: cabecera compacta, aviso `2 críticas sin atender`, tarjetas con `Crítica`, `Atender` y `Ver detalle` táctiles, y barra inferior de 4 pestañas (`Alertas`, `Mapa`, `Histórico`, `Turno`). |
| `guardia-claro.png` | `Movil.dc.html` (claro, 390 × 844) | Fiel a la maqueta en tema claro. |

---

## Observaciones menores
- En `specs/ui-extensions/traceability.md`, las filas `R1`–`R16` aún conservan `pendiente` (el implementer dejó anotado que los hashes finales de trazabilidad quedan a cargo del leader al cerrar `#17`).

---

## Verificación ejecutada
- `./init.sh` (pasada completa):
  - API unitarios: `400/400 pass`, `0 fail`
  - Web unitarios: `54/54 pass`, `0 fail`
  - Playwright E2E: `95` pasaron en la pasada paralela (fallaron 3 por colisión de puertos `EADDRINUSE` / ejecución concurrente en otro worktree: `catalog-severity.spec.ts`, `dashboard-export.spec.ts`, `r11-states.spec.ts`); al repetir esos 3 specs en solitario pasaron `10/10` (`22.8 s`).
- `pnpm --filter api test:integration`: `164/164 pass` (`78 suites`, `0 fail`)
- `node --test 'tests/**/!(*.integration).test.ts'`: `24/24 pass` (`6 suites`, `0 fail`)
- `pnpm typecheck`: exit `0` (`svelte-check found 0 errors and 0 warnings` + `tsc --noEmit`)
