# review: ui-redesign (#20, TIV-20)
Fecha: 2026-12-09
Rama: `TIV-20-ui-redesign` (HEAD revisado `d8abd07`)
Veredicto: **APROBADO**

> Re-revisión enfocada sobre `d8abd07` tras el rechazo `b9d6a5f`. Las dos correcciones obligatorias quedaron resueltas (`ops-readonly.spec.ts` y `specs/ui-redesign/traceability.md`), manteniendo aprobados los puntos visuales (a)–(f), la matriz completa de `136` capturas coexistiendo en `apps/web/tests/screenshots/ui-redesign/`, axe sin `serious`/`critical` y el resto de pruebas del workspace.

---

## Correcciones verificadas (`b9d6a5f..HEAD`)

1. **`apps/web/tests/ops-readonly.spec.ts` (línea 87)**: actualizado a `rgb(177, 192, 191)` (`#b1c0bf`, token `--muted` aprobado en `specs/ui-redesign/design.md`), manteniendo intactas la comprobación de solo lectura y el botón `Atender`. Verificado en verde (`1 passed (6.9s)`).
2. **`specs/ui-redesign/traceability.md`**: todas las filas `R1`–`R13` completadas con sus pruebas y commits (`6158349`, `29ae9e0`), sin filas `"pendiente"`.

---

## Verificación de puntos (a)–(f) (confirmados en `b9d6a5f`)

- **(a) Inventario completo**: preservado en todas las vistas, roles, `America/Mexico_City` y `read_only`.
- **(b) Responsive `360–1920` y `44 px` táctil**: verificado en `ui-redesign-a.spec.ts` (`16/16`), `ui-responsive.spec.ts` y `r12-keyboard.spec.ts`.
- **(c) Integridad de E2E existentes**: sin relajación de aserciones; únicamente actualización del valor esperado de `--muted` en `ops-readonly.spec.ts`.
- **(d) Accesibilidad (`axe`)**: `0` violaciones `serious` o `critical`.
- **(e) Revisión visual (`390`, `1440`, `1920` en oscuro y claro)**: `136` capturas de la matriz completa (`86` de parte A + `50` de parte B) en `apps/web/tests/screenshots/ui-redesign/`, paleta `#121A18` / `#2E8B74` / `#5BE08E` e IBM Plex Sans/Mono sin degradados morados ni emojis decorativos.
- **(f) Higiene**: `0` ocurrencias de `console.log`.

---

## Verificación ejecutada (contra Postgres activo)
- `pnpm --filter @tive/web exec playwright test tests/ops-readonly.spec.ts`: `1 passed (6.9s)`
- `pnpm --filter @tive/web test`:
  - `apps/web` unitarias: `86/86 pass` (`20 suites`, `0 fail`)
  - Playwright E2E: `132` pasaron en la corrida general (`gap-webhook.spec.ts` dio `EADDRINUSE` en `47226`) + `7/7 passed (18.2s)` al reintentar `gap-webhook.spec.ts` (`139/139` E2E en verde)
- Previo en `29ae9e0` (sin cambios de código de API/raíz desde entonces): `apps/api` integración `174/174 pass`, raíz unitarias `24/24 pass`, `pnpm typecheck` (`svelte-check found 0 errors and 0 warnings`).
