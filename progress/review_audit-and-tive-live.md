# review: audit-and-tive-live (#18, TIV-18)
Fecha: 2026-12-08
Rama: `TIV-18-audit-and-tive-live` (HEAD revisado `55c3f61`)
Veredicto: APROBADO

---

## Revisión enfocada (sobre `552228f` / merge `55c3f61`)

### 1. Verificación de correcciones obligatorias (`c763b01`)

| Corrección solicitada | Estado | Evidencia en capturas |
|---|---|---|
| **1. Cabecera global en Administración** | Cumplido | `admin-auditoria-oscuro.png` y `admin-auditoria-claro.png` muestran `Administración` completa sin corte (`Administració`) ni solape con la píldora del webhook |
| **2. Sección Auditoría (`Admin.dc.html`)** | Cumplido | Título `h1` `Auditoría`, campo de búsqueda con borde y fondo `--panel2`, botón `Buscar` estilado y tabla contenida en panel con borde `--line` |
| **3. Detalle con sesión y `TiveLivePanel`** | Cumplido | `Consultar en Tive` en la barra de acciones de la cabecera junto a `Atender` y `Resolver incidencia`; resultado dentro de tarjeta `Consulta en vivo` con «Resolución en Tive no disponible» y Hora de México; `Exportar Excel` y `Añadir observación` con estilo de botón; eje X de `Lecturas` (`11:53`) sin etiquetas encimadas |
| **4. Capturas y `./init.sh` en verde** | Cumplido | `admin-auditoria-oscuro/claro.png`, `detalle-tive-live.png` y `main-sesion-oscuro/claro.png` verificadas; `./init.sh` exit `0` |

### 2. Evaluación de los puntos (a)–(d)

- **(a) Etiqueta `Operativa` sobre `Lecturas`**: visible en `detalle-tive-live.png` y `main-sesion-oscuro/claro.png`. Se registra como **observación menor** (no afecta la legibilidad ni la estructura general).
- **(b) Tarjeta `Consulta en vivo` vacía antes de consultar (`main-sesion-oscuro/claro.png`)**: reserva el contenedor de la región antes de pulsar `Consultar en Tive`; se registra como **observación menor** (opcionalmente podría mostrar un texto guía breve mientras no haya consulta).
- **(c) Cambio en `apps/web/tests/audit-tive-live.spec.ts` (línea 290)**: cambia `getByText('Consulta en vivo').first().toHaveCount(0)` por `getByRole('region', { name: 'Consulta en vivo a Tive' }).getByText('Resolución en Tive no disponible').toHaveCount(0)`. **No relaja R12**: como el encabezado de la tarjeta `Consulta en vivo` permanece montado, comprobar la ausencia de `Resolución en Tive no disponible` dentro de la región confirma igualmente que el resultado previo se retira al cambiar de incidencia; además el test sin sesión mantiene la verificación de ocultar botón y resultado.
- **(d) `apps/web/tests/ops-actions.spec.ts`**: únicamente actualiza selectores (`detailSection(page)` para `Atender` y `En progreso · mon@example.com` ubicados en la cabecera del detalle), conservando intactas todas las aserciones de negocio y BD.

- **Observaciones menores resueltas (`884b11a`, HEAD `79d99b0`)**: `Operativa` encapsulada en `.panel.ops-card` y texto guía «Pulsa «Consultar en Tive» para ver el estado en vivo.» visible en `Consulta en vivo` antes de consultar (`main-sesion-oscuro/claro.png` y `detalle-tive-live.png`).

---

## Tabla R-id → evidencia (cierre completo R1–R13)

| R-id | Evidencia verificada | Estado |
|---|---|---|
| R1–R4, R6–R11 | Aprobados en `progress/review_audit-and-tive-live_backend.md` + `170/170` integración en `./init.sh` | Aprobado |
| R5 | `audit-tive-live.spec.ts` + `admin-auditoria-oscuro/claro.png` fieles a `Admin.dc.html` (solo admin, cursor, búsqueda literal, hora MX, `Quién` con correo vigente) | Aprobado |
| R12 | `audit-tive-live.spec.ts` + `detalle-tive-live.png` + `main-sesion-oscuro/claro.png` (consulta explícita con sesión, «Resolución en Tive no disponible», espera `429`, retiro al cambiar de incidencia) | Aprobado |
| R13 | `audit-tive-live.spec.ts::R13` (axe sin `serious`/`critical`), `specs/audit-and-tive-live/traceability.md` sin filas `pendiente`, `./init.sh` completo en verde | Aprobado |

---

## Tabla captura → tablero → diferencias restantes

| Captura | Tablero maqueta | Diferencias restantes |
|---|---|---|
| `admin-auditoria-oscuro.png` | `Admin.dc.html` (oscuro) | Fiel a `Admin.dc.html` |
| `admin-auditoria-claro.png` | `Admin.dc.html` (claro) | Fiel a `Admin.dc.html` |
| `detalle-tive-live.png` | `Main.dc.html` (oscuro, con sesión y consulta) | Fiel a `Main.dc.html`; observación menor: etiqueta `Operativa` sobre `Lecturas` |
| `main-sesion-oscuro.png` | `Main.dc.html` (oscuro, con sesión) | Fiel a `Main.dc.html`; observaciones menores: etiqueta `Operativa` sobre `Lecturas` y tarjeta `Consulta en vivo` vacía antes de consultar |
| `main-sesion-claro.png` | `Main.dc.html` (claro, con sesión) | Mismas observaciones menores que `main-sesion-oscuro.png` (nota: en `main-sesion-claro.png` el mapa muestra `Cargando mapa...` por el timing de captura de teselas) |

---

## Output de ./init.sh
```
Comando: ./init.sh (sin argumentos, en .worktrees/impl-audit-and-tive-live/)
Código de salida: 0 (Duration: 5m55s)
Tests: ✅ Tests pasados (346 s)
  - apps/api integration: 170/170 pass (suites 78, fail 0, skipped 0)
  - root integration: 4/4 pass (suites 2, fail 0, skipped 0)
  - Playwright E2E: 110 passed (4.9m)
Typecheck: ✅ Typecheck sin errores (tsc --noEmit + svelte-check found 0 errors and 0 warnings)
```
