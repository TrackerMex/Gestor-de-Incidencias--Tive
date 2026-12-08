# review: ui-console (segunda revisión)
Fecha: 2026-12-08
Rama: `TIV-16-ui-console` (HEAD revisado `aa3b774`)
Veredicto: RECHAZADO

> Gran avance en Analítica, Administración, Login, cabecera y eliminación de la `<dl>` y chips duplicados; todas las suites pasan sin relajar aserciones de negocio y `svelte-check` reporta `0 errors and 0 warnings`. Sin embargo, en `main-oscuro.png` y `main-claro.png` persisten los puntos **I**, **J** y sobre todo **K** (bloque suelto sin tarjeta con texto plano y gráfica uPlot con eje cortado debajo de Protocolo/Observaciones), que impiden que la consola se vea como `Main.dc.html`.

---

## Tabla de correcciones obligatorias anteriores → estado

| Corrección solicitada (1.ª revisión) | Estado | Evidencia |
|---|---|---|
| **Analítica**: corregir porcentajes `267 %`/`133 %` | Cumplido | `analitica-oscuro.png` y `analitica-claro.png` muestran `Crítica: 2 67 %`, `Relevante: 1 33 %`, `Ordinaria: 0 0 %` |
| **Analítica**: KPIs verticales como `Analitica.dc.html` | Cumplido | Las 4 tarjetas muestran etiqueta arriba, valor mono grande en medio y nota abajo |
| **Analítica**: evitar duplicar gráfica + tabla y corte de `Dispositivos reincidentes` | Cumplido | Tablas ocultas accesibles (`sr-only`); `Dispositivos reincidentes` visible |
| **Administración**: mostrar solo sección activa, tabla/tarjetas `Admin.dc.html`, sin `Volver al listado` | Cumplido | `admin-oscuro.png` y `admin-claro.png` reproducen `Admin.dc.html` con tabla, `.sev` y `role=note` |
| **Administración**: eliminar warning de `svelte-check` | Cumplido | `./init.sh` reporta `svelte-check found 0 errors and 0 warnings` |
| **Cabecera en `/login`**: sin desborde ni corte de `Iniciar sesión` | Cumplido | En las 4 capturas de `login-*.png`, `Iniciar sesión` queda completo dentro del viewport (nota menor: `Modo muro` salta a segunda línea dentro de `<nav>`) |
| **Login error (R10)**: texto `Correo o contraseña incorrectos.` | Cumplido | `login-error.png` muestra exactamente `Correo o contraseña incorrectos.` |
| **Consola (C)**: una fila de chips con conteos y `Mías`; filtros avanzados en `/history` | Parcial (punto **J**) | Una fila con `Todas2`, `Críticas2`, `Sin atender1`, `Mías`, `Simulaciones0`; faltan espacios entre etiqueta y conteo |
| **Consola (D)**: ocultar `Volver al listado` en `>= 1280 px` | Cumplido | Oculto en `main-*.png` y `admin-*.png` |
| **Consola (E)**: eliminar `<dl>` cruda bajo el detalle | Cumplido | Eliminada; `r8-detail.spec.ts` verifica `Envío ship-map` y `Recibida 2026-11-30 23:30:00` en el detalle |
| **Consola (F)**: quitar `Resuelta Resuelta` y fecha suelta al final de la fila | Cumplido | Fila resuelta muestra `Resuelta · Pendiente de revisión`; `r7-list.spec.ts` verifica la fecha MX en el detalle |
| **Consola**: `white-space: nowrap` en `3 h 00 m` (KPI y `Tiempo sin cerrar`) | **Pendiente (punto I)** | Sigue partiéndose en dos líneas (`3 h 00` / `m`) en `main-oscuro.png` y `main-claro.png` |
| **Consola**: pie de página visible en captura | Cumplido | Visible y legible en `main-oscuro.png` y `main-claro.png` |
| **Integridad de tests ajustados (`4caf6ad..HEAD`)** | Cumplido | Diff revisado en `apps/web/tests/`: los ajustes solo actualizan rutas (`/history`) o selectores sin relajar aserciones de negocio ni DB |

---

## Tabla captura → tablero → diferencias restantes

| Captura | Tablero maqueta | Diferencias restantes |
|---|---|---|
| `main-oscuro.png` | `Main.dc.html` (oscuro) | **I)** `3 h 00 m` se parte en 2 líneas en KPI `Más antigua sin atender` y tarjeta `Tiempo sin cerrar`. **J)** Conteos pegados en chips (`Todas2`, `Críticas2`, `Sin atender1`, `Simulaciones0`). **K)** Bloque suelto sin tarjeta debajo de Protocolo/Observaciones (`Fases de la alerta`, `Inicia sesión para atender o resolver.`, `Temperatura`, `Última lectura…` y gráfica uPlot con eje `:00:13` cortado). **L)** Atribución duplicada (`© OpenStreetMap` dentro del mapa y `OpenStreetMap contributors` debajo de `Mapa del envío`). |
| `main-claro.png` | `Main.dc.html` (claro) | Mismas 4 diferencias (**I, J, K, L**) que `main-oscuro.png` en tema claro. |
| `analitica-oscuro.png` | `Analitica.dc.html` (oscuro) | Sin diferencias bloqueantes; observación menor: espacio visual entre conteo y porcentaje (`Crítica: 2 67 %`). |
| `analitica-claro.png` | `Analitica.dc.html` (claro) | Igual que `analitica-oscuro.png`. |
| `admin-oscuro.png` | `Admin.dc.html` (oscuro) | Fiel a `Admin.dc.html` (sin diferencias bloqueantes). |
| `admin-claro.png` | `Admin.dc.html` (claro) | Fiel a `Admin.dc.html` (sin diferencias bloqueantes). |
| `login-normal.png` | `Login.dc.html` (normal) | Fiel a `Login.dc.html`; observación menor: en la cabecera `Modo muro` envuelve a segunda línea dentro de `<nav>`. |
| `login-error.png` | `Login.dc.html` (error) | Fiel a `Login.dc.html` con `Correo o contraseña incorrectos.`. |
| `login-expirada.png` | `Login.dc.html` (expirada) | Fiel a `Login.dc.html`. |
| `login-enviando.png` | `Login.dc.html` (enviando) | Fiel a `Login.dc.html`. |

---

## Correcciones obligatorias (puntos I, J, K de `main-oscuro.png` / `main-claro.png`)

1. **I — Evitar salto de línea en `3 h 00 m`**: en `KpiStrip.svelte` (`Más antigua sin atender`) y `Detail.svelte` (`Tiempo sin cerrar`), aplicar `white-space: nowrap` al valor (y reducir el tamaño de fuente cuando supere una hora si hace falta) para que `3 h 00 m` quede en una sola línea.
2. **J — Separar conteos de los chips**: en `Console.svelte`, separar la etiqueta del número (`Todas 2`, `Críticas 2`, `Sin atender 1`, `Simulaciones 0`) con el número en fuente mono y color `--muted`, como en `Main.dc.html`.
3. **K — Eliminar bloque suelto bajo el detalle**: en `Detail.svelte`:
   - Quitar `Fases de la alerta` debajo de Protocolo/Observaciones (las fases ya viven en la `Bitácora` de la columna Contexto).
   - Ubicar el aviso `Inicia sesión para atender o resolver.` únicamente en la zona de acciones de la cabecera del detalle (como en `Main.dc.html`), no repetido debajo.
   - Si se conserva la gráfica uPlot de telemetría en `#16`, encapsularla en una tarjeta con borde/fondo `.panel` («Lecturas») con padding suficiente para que no se corte el eje izquierdo (`:00:13`) y manteniendo los selectores de `r8-detail` / `r10-live`.
4. **Observación menor (L)**: dejar una sola atribución de OpenStreetMap en `ContextPanel.svelte` (bastante con `© OpenStreetMap` dentro del mapa).

---

## Output de ./init.sh
```
Comando: ./init.sh (sin argumentos, en .worktrees/impl-ui-console/)
Código de salida: 0 (Duration: 4m45s)
Tests: ✅ Tests pasados (278 s)
  - apps/api integration: 164/164 pass (suites 78, fail 0, skipped 0)
  - root integration: 4/4 pass (suites 2, fail 0, skipped 0)
  - Playwright E2E: 95 passed (3.9m)
Typecheck: ✅ Typecheck sin errores (tsc --noEmit + svelte-check found 0 errors and 0 warnings)
```
