# review: ui-console (tercera revisión — enfocada en I–L)
Fecha: 2026-12-08
Rama: `TIV-16-ui-console` (HEAD revisado `5ca43cb`)
Veredicto: APROBADO

> Revisión enfocada sobre `0145775` y `d54e910` (merge `5ca43cb`), complementando la aprobación previa de Analítica, Administración, Login, cabecera, tema, atajos, responsividad y no regresión (`a391db0`). Todos los puntos **I, J, K, L** quedaron resueltos, ningún test relajó aserciones (`apps/web/tests/*.spec.ts` intactos desde `2da0c03`) y `./init.sh` pasa completo en verde.

---

## Tabla de correcciones (I–L) → estado

| Punto | Corrección requerida | Estado | Evidencia en diff (`2da0c03..HEAD`) y capturas (`main-oscuro.png`, `main-claro.png`) |
|---|---|---|---|
| **I** | Evitar salto de línea en `3 h 00 m` en KPI `Más antigua sin atender` y tarjeta `Tiempo sin cerrar` | Cumplido | `KpiStrip.svelte` y `Detail.svelte` aplican `white-space: nowrap`; en `main-oscuro.png` y `main-claro.png` `3 h 00 m` se muestra en una sola línea tanto en el KPI como en `Tiempo sin cerrar` |
| **J** | Separar conteos de la etiqueta en los chips de cola (`Todas 2`, `Críticas 2`, `Sin atender 1`, `Mías`, `Simulaciones 0`) | Cumplido | `Console.svelte` separa etiqueta y número en mono `--muted` en `main-oscuro.png` y `main-claro.png` |
| **K** | Eliminar bloque suelto bajo el detalle (`Fases de la alerta`, aviso de sesión duplicado y gráfica sin tarjeta con eje cortado) | Cumplido | `Detail.svelte` elimina `Fases de la alerta` (ya en `Bitácora`), deja `Inicia sesión para atender o resolver.` en la cabecera del detalle y encapsula la gráfica uPlot en tarjeta `.panel` «Lecturas» con ejes completos (`12.4`–`13`, `12-08 11:00`–`11:50`) |
| **L** | Dejar una sola atribución de OpenStreetMap | Cumplido | `ContextPanel.svelte` conserva únicamente `© OpenStreetMap` dentro del mapa |

---

## Tabla captura → tablero → estado final

| Captura | Tablero maqueta | Estado |
|---|---|---|
| `main-oscuro.png` | `Main.dc.html` (oscuro) | Fiel a la maqueta (cabecera, 6 KPIs, 3 columnas, mapa OSM, bitácora, tarjeta `Lecturas` y pie visibles) |
| `main-claro.png` | `Main.dc.html` (claro) | Fiel a la maqueta en tema claro |
| `analitica-oscuro.png` / `analitica-claro.png` | `Analitica.dc.html` | Aprobado en revisión anterior (`a391db0`) |
| `admin-oscuro.png` / `admin-claro.png` | `Admin.dc.html` | Aprobado en revisión anterior (`a391db0`) |
| `login-normal/error/expirada/enviando.png` | `Login.dc.html` | Aprobado en revisión anterior (`a391db0`) |

---

## Observaciones menores
- En `main-oscuro.png` y `main-claro.png`, el chip `Simulaciones 0` envuelve a una segunda línea dentro del grupo de chips de la cola (~380 px); no rompe la legibilidad ni la composición general.

---

## Output de ./init.sh
```
Comando: ./init.sh (sin argumentos, en .worktrees/impl-ui-console/)
Código de salida: 0 (Duration: 4m55s)
Tests: ✅ Tests pasados (290 s)
  - apps/api integration: 164/164 pass (suites 78, fail 0, skipped 0)
  - root integration: 4/4 pass (suites 2, fail 0, skipped 0)
  - Playwright E2E: 95 passed (4.0m)
Typecheck: ✅ Typecheck sin errores (tsc --noEmit + svelte-check found 0 errors and 0 warnings)
```
