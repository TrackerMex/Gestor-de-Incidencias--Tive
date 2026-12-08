# review: audit-and-tive-live (#18, TIV-18)
Fecha: 2026-12-08
Rama: `TIV-18-audit-and-tive-live` (HEAD revisado `e612d17`)
Veredicto: RECHAZADO

> El backend (`R1`–`R4`, `R6`–`R11`) ya fue aprobado en `progress/review_audit-and-tive-live_backend.md`, `specs/audit-and-tive-live/traceability.md` no tiene filas `pendiente`, ningún test E2E existente fue relajado (`git diff main..HEAD -- apps/web/tests/` solo añade `audit-tive-live.spec.ts`) y `./init.sh` pasa completo en verde (`109` Playwright, `170` API integración, `4` raíz, `0` errores/warnings de `svelte-check`).
> Sin embargo, al comparar `admin-auditoria-oscuro.png`, `admin-auditoria-claro.png` y `detalle-tive-live.png` con `Admin.dc.html` y `Main.dc.html`, las vistas montadas carecen del estilo de paneles, botones e inputs de la maqueta y presentan solapes visuales.

---

## Tabla R-id → evidencia

| R-id | Evidencia verificada | Estado |
|---|---|---|
| R1–R4, R6–R11 | Aprobados en `progress/review_audit-and-tive-live_backend.md` + `audit-and-tive-live.integration.test.ts` dentro de los `170/170` de `./init.sh` | Cumplido |
| R5 | Funcionalidad cubierta en `audit-tive-live.spec.ts` (solo admin, búsqueda literal, cursor, hora de México, `Quién` con correo vigente); **rechazo visual** respecto a `Admin.dc.html` en `admin-auditoria-*.png` | Rechazado (visual) |
| R12 | Funcionalidad cubierta en `audit-tive-live.spec.ts` (solo con sesión, «Resolución en Tive no disponible», espera `429`, descarte por cambio de selección); **rechazo visual** respecto a `Main.dc.html` en `detalle-tive-live.png` | Rechazado (visual) |
| R13 | `audit-tive-live.spec.ts::R13` pasa axe y genera las 3 capturas; **rechazo visual** en la comparación contra `Admin.dc.html` y `Main.dc.html` | Rechazado (visual) |

---

## Tabla captura → tablero → diferencias

| Captura | Tablero maqueta | Diferencias observadas |
|---|---|---|
| `admin-auditoria-oscuro.png` | `Admin.dc.html` (oscuro) | 1) En la cabecera global, el enlace `Administración` queda cortado (`Administració`) y el punto rojo del webhook se encima sobre la `o`. 2) En la sección `Auditoría`, el título `Auditoría` aparece en texto plano de 14 px, la etiqueta `Usuario, acción o incidencia` no muestra caja/borde de `<input>` visible y `Buscar` se ve como texto plano sin estilo de botón. 3) La tabla de auditoría no está contenida dentro de un panel con borde (`--panel` / `--line`, `border-radius: 8px`) ni deja visible la paginación/pie como `Admin.dc.html`. |
| `admin-auditoria-claro.png` | `Admin.dc.html` (claro) | Mismas diferencias que `admin-auditoria-oscuro.png` en tema claro. |
| `detalle-tive-live.png` | `Main.dc.html` (oscuro, con sesión) | 1) El botón `Consultar en Tive` no está en la cabecera del detalle junto a `Resolver incidencia` con estilo `.ghost`, sino como texto plano sin estilo debajo de las 3 tarjetas. 2) El resultado de `TiveLivePanel` (`Consulta en vivo…`, `Condición activa…`, `Resolución en Tive no disponible`, `Última medición del envío`, `Temperatura`, `Humedad`, `Luz`) se renderiza como texto plano suelto sin tarjeta, borde ni rejilla. 3) Aparece un bloque suelto sin tarjeta `Operativa / Abierta / Atender` debajo de Protocolo/Observaciones. 4) Los botones `Exportar Excel` (en la cola) y `Añadir observación` (en Observaciones) se ven como texto plano sin estilo de botón. 5) En la tarjeta `Lecturas`, las etiquetas del eje X de uPlot (`04-01 00:00`) se enciman entre sí. |

---

## Correcciones obligatorias

1. **Cabecera global en Administración (`App.svelte` / `app.css`)**: evitar que `Administración` quede cortada (`Administració`) y pisada por la píldora del webhook.
2. **Sección Auditoría (`AuditLogView.svelte` / `Admin.svelte`)**: aplicar el diseño de `Admin.dc.html` (encabezado `h1` 22 px, campo de búsqueda con borde y fondo `--panel2`, botón `Buscar` estilado, y tabla dentro de un panel con borde `--line` y radio `8 px`).
3. **Detalle con sesión y `TiveLivePanel` (`Detail.svelte` / `TiveLivePanel.svelte`)**:
   - Ubicar `Consultar en Tive` como botón `.ghost` en la barra de acciones de la cabecera del detalle junto a `Resolver incidencia` (como `Main.dc.html`), y mostrar el resultado de la consulta en vivo dentro de una tarjeta/panel con estilo consistente (no texto plano suelto).
   - Eliminar o integrar en el estilo de tarjetas/cabecera el bloque suelto `Operativa / Abierta / Atender`.
   - Restaurar el estilo de botón en `Exportar Excel` y `Añadir observación`.
   - Evitar que las etiquetas del eje X de la gráfica `Lecturas` se encimen entre sí.
4. Regenerar `admin-auditoria-oscuro.png`, `admin-auditoria-claro.png` y `detalle-tive-live.png` y confirmar `./init.sh` en verde.

---

## Output de ./init.sh
```
Comando: ./init.sh (sin argumentos, en .worktrees/impl-audit-and-tive-live/)
Código de salida: 0 (Duration: 5m20s)
Tests: ✅ Tests pasados (313 s)
  - apps/api integration: 170/170 pass (suites 78, fail 0, skipped 0)
  - root integration: 4/4 pass (suites 2, fail 0, skipped 0)
  - Playwright E2E: 109 passed (4.4m)
Typecheck: ✅ Typecheck sin errores (tsc --noEmit + svelte-check found 0 errors and 0 warnings)
```
