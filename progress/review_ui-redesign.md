# review: ui-redesign (#20, TIV-20)
Fecha: 2026-12-09
Rama: `TIV-20-ui-redesign` (HEAD revisado `29ae9e0`)
Veredicto: **RECHAZADO**

> La parte visual, la jerarquía de información, el sistema de tokens en oscuro y claro (`360–1920 px`), las `136` capturas regeneradas coexistiendo (`86` de parte A + `50` de parte B), axe sin `serious`/`critical`, `0` `console.log`, `svelte-check` (`0` errores/warnings) y `174/174` integración de API cumplen `specs/ui-redesign/`.
> Sin embargo, según `.claude/agents/reviewer.md`, no se puede aprobar porque:
> 1) `apps/web/tests/ops-readonly.spec.ts:59` **falla** al comparar `--muted` contra el RGB antiguo (`rgb(154, 164, 178)` vs `rgb(177, 192, 191)` de `#B1C0BF`).
> 2) `specs/ui-redesign/traceability.md` tiene las 13 filas (`R1`–`R13`) en `"pendiente"`.

---

## Verificación de puntos (a)–(f)

- **(a) Inventario completo**: verificado en `apps/web/tests/ui-redesign-a.spec.ts`, `progress/impl_ui-redesign-a.md`, `progress/impl_ui-redesign-b.md` y capturas `monitoreo-detalle-*`, `historico-*`, `analitica-*`, `admin-*`, `muro-*`, `guardia-*`, `login-*`; se conservan todos los datos, acciones, roles, `America/Mexico_City` y `read_only`.
- **(b) Responsive `360–1920` y `44 px` táctil**: verificado en la matriz de `ui-redesign-a.spec.ts` (`16/16 pass`), `ui-responsive.spec.ts` y `r12-keyboard.spec.ts`.
- **(c) Integridad de E2E existentes**: `git diff main..HEAD -- apps/web/tests/ ':(exclude)apps/web/tests/screenshots'` solo añade `apps/web/tests/ui-redesign-a.spec.ts`; ningún test existente relajó aserciones. `ops-readonly.spec.ts` falla únicamente por el cambio de valor del token `--muted`.
- **(d) Accesibilidad (`axe`)**: `0` violaciones `serious` o `critical` en `ui-redesign-a.spec.ts`, `ui-a11y.spec.ts`, `ui-extensions.spec.ts` y `audit-tive-live.spec.ts`.
- **(e) Revisión visual (`390`, `1440`, `1920` en oscuro y claro)**: paleta operativa coherente (`#121A18` / `#2E8B74` / `#5BE08E`), IBM Plex Sans/Mono, sin degradados morados, sin tarjetas genéricas idénticas ni emojis decorativos; `136` PNGs de la matriz completa regenerados y coexistiendo en `apps/web/tests/screenshots/ui-redesign/`.
- **(f) Higiene**: `rg -n "console\.log" apps/web/src apps/api/src` devolvió `0` ocurrencias.

---

## Correcciones obligatorias

1. **`apps/web/tests/ops-readonly.spec.ts`**: actualizar la aserción de color de `--muted` (línea 87) para comparar contra el valor computado actual de `var(--muted)` (`rgb(177, 192, 191)` en oscuro / `getComputedStyle(document.documentElement).getPropertyValue('--muted')`) sin relajar la comprobación de solo lectura.
2. **`specs/ui-redesign/traceability.md`**: rellenar todas las filas `R1`–`R13` con su test y commit correspondiente sin dejar ninguna fila en `"pendiente"`.

---

## Verificación ejecutada
- `./init.sh`: validación del harness en verde; `docker compose up` detenido porque el puerto `5432` ya está ocupado por `gestor-de-incidencias--tive-postgres-1` (sin ejecutar `docker compose down`).
- Contra el Postgres activo:
  - `apps/web/tests/ui-redesign-a.spec.ts`: `16 passed (53.0s)` (`86` capturas parte A regeneradas; `136` PNGs totales en `apps/web/tests/screenshots/ui-redesign/`).
  - `pnpm -r test && node --test 'tests/**/!(*.integration).test.ts'`: `135` E2E pasaron; `catalog-severity.spec.ts` dio `EADDRINUSE` en `47218` y pasó `3/3 (7.1s)` al reintentarse; **`ops-readonly.spec.ts:59` falló** (`Expected: "rgb(154, 164, 178)"`, `Received: "rgb(177, 192, 191)"`).
  - `apps/web` unitarias: `86/86 pass` (`20 suites`, `0 fail`).
  - Raíz unitarias: `24/24 pass` (`6 suites`, `0 fail`).
  - `pnpm -r test:integration`: `apps/api` `174/174 pass` (`78 suites`, `0 fail`).
  - `pnpm typecheck` + `pnpm exec tsc --noEmit -p .`: exit `0` (`svelte-check found 0 errors and 0 warnings`).
