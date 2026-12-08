# impl web: Omnisource solo lectura (A3, TIV-1)

Fecha: 2026-12-08
Rama: `TIV-1-omnisource-readonly` (solo `apps/web`; el backend lo hace Codex en paralelo).
Contrato: con `TIVE_READ_ONLY=true` la API devuelve `state: 'read_only'` en la
sincronización; la UI muestra «Solo lectura: no se envía a Tive» en `--muted`,
sin reintento, donde hoy se muestra el estado de sync.

## Archivos creados

- `apps/web/tests/ops-readonly.spec.ts`. E2E A3 con `read_only` simulado
  (mock de `GET /api/incidents/*/operations` con `failedJobId` informado a
  propósito). Puertos 47242/57242, BD scratch `web-ops-readonly`.

## Archivos modificados (solo apps/web)

- `apps/web/src/lib/api.ts`. `OperationsSync['state']` admite `'read_only'`.
- `apps/web/src/pages/Detail.svelte`.
  - `syncLabel()` mapea `read_only` → `«Solo lectura: no se envía a Tive»`.
  - Tarjeta «Estado en Tive»: con `read_only` muestra la etiqueta en
    `.card-note` (`--muted`) en vez del valor mono; el resto de estados intacto.
  - Sección «Acciones operativas»: con `read_only` muestra la etiqueta en
    `.sync-readonly` (`--muted`) sin el prefijo «Sincronización:», sin
    «próximo intento»/motivo y sin «Reprogramar sincronización» (la rama de
    `failed` no se alcanza; el botón de reintento de carga de operativa, ajeno
    al sync, se conserva). Resto de estados intacto.
- Ningún otro punto muestra estado de sync (verificado con el grafo de
  `apps/web/src`: `syncLabel`/`requeue` solo en `Detail.svelte`;
  `ContextPanel`, `Console`, `GuidedCloseDialog` y `Wall` no renderizan el
  estado): no hizo falta tocarlos.

## Requisito cubierto

- A3: etiqueta «Solo lectura: no se envía a Tive» en `--muted` (tarjeta y
  operativa), sin botón de reintento aunque venga `failedJobId`, y operativa
  local intacta (`Atender` visible). Sin relajar aserciones: en
  `ops-actions.spec.ts` no hizo falta cambiar nada (sus seeds nunca devuelven
  `read_only`; solo se añadió la spec nueva).

## Verificación (solo specs afectados, sin `./init.sh` completo)

- `pnpm typecheck`: 0 errores y 0 avisos.
- `vite build`: verde (dist regenerado para la e2e).
- Nueva `ops-readonly.spec.ts`: 1/1 (incluye color computado `rgb(154, 164, 178)`
  de `--muted` en oscuro y conteo 2 de la etiqueta).
- Regresión: `ops-actions` + `ui-console` + `r8-detail` + `audit-tive-live`:
  34/34 en verde; unitarias web 58/58.
- Capturas regeneradas por las suites (`detalle-tive-live.png`,
  `main-sesion-*.png`, resto por footer/SSE): sin commit (lo hace el leader).

## Notas para Codex / reviewer

- El `h3` «Consulta en vivo» del panel y la etiqueta de solo lectura conviven;
  la spec nueva lo cubre.
- `traceability.md` y commits los gestiona el leader (indicación expresa de no
  hacer commit).
