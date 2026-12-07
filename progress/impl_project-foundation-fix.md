# impl: fix observaciones reviewer project-foundation (R13 + docs/conventions)

Fecha: 2026-12-07 · Rama: `TIV-11-project-foundation` (sin cambio de rama)

Corrige las observaciones 1 y 2 de `progress/review_project-foundation.md`
sin tocar `feature_list.json`, `STATUS.md`, `progress/current.md` ni el panel.
Sin push ni merge (2 commits locales).

## Archivos creados

- `apps/api/src/health/infrastructure/postgres-database-health-probe.test.ts` — test
  unitario `R13: la sonda rechaza connectionString vacía sin abrir conexiones`
  (constructor lanza con `''` y con `'   '`). Test rojo antes del fix
  (`Missing expected exception`), verde después.

## Archivos modificados

- `apps/api/src/health/infrastructure/postgres-database-health-probe.ts` — el
  constructor falla rápido (`throw`) con `connectionString` vacía o en blanco,
  antes de crear el `Pool`. Sin pool no hay socket y no quedan handles vivos.
- `tests/integration-scripts.test.ts` — el test
  `sin DATABASE_URL el test de integración falla en lugar de saltarse`
  mantiene sus aserciones R13 (`exit ≠ 0`, `skipped 0`) y añade guarda de
  regresión: el hijo debe terminar en `< 30 s`. Rojo antes del fix
  (`el hijo tardó 60255 ms; posible handle vivo`), verde después (~550 ms).
- `docs/conventions.md` — eliminadas las líneas 27–28
  (`---|---|---` y `| — | — | — |`), restos de plantilla bajo la tabla
  de nombres de archivos.
- `specs/project-foundation/traceability.md` — fila R13 ampliada con el nuevo
  test unitario, la aserción `< 30 s` y el hash del fix (`fee7361`).

## Causa raíz (observación 1)

Con `connectionString: ''`, `pg@8.23.1` usa los valores por defecto
(usuario del SO, **sin password**) y conecta por TCP contra el Postgres
alcanzable (`localhost:5432`). El fallo de autenticación **sin password**
deja el socket establecido sin destruir (`local=… remote=…:5432`,
`destroyed=false` tras `pool.end()`), y ese handle mantiene vivo el event
loop ~60 s. Reproducido con `timeout` + `process._getActiveHandles()`:

- `''` → `check: down`, `close: 0 ms`, socket `::1:… → ::1:5432` vivo → el
  proceso no sale solo (`exit=124` por `timeout`).
- Controles sin fuga (`exit=0`, solo sockets de stdio): URL con password
  incorrecta contra puerto cerrado, auth con password incorrecta contra el
  servidor vivo, URL real (`check: up`) y usuario sin password contra
  `127.0.0.1`… este último **sí** fugaba, lo que acotó la causa al path
  "auth fallida sin password contra servidor alcanzable", no al `''` en sí.

El fix evita ese path por construcción: la sonda nunca abre el pool con URL
vacía (en producción `loadConfig` ya la rechaza, así que no cambia ningún
comportamiento válido). R13 no se debilita: sin `DATABASE_URL` el hijo sigue
fallando (test 1 `DATABASE_URL definida` + test 2 que ahora lanza en el
constructor) con `exit ≠ 0` y `skipped 0`.

## Requisitos cubiertos

- R13: `tests/integration-scripts.test.ts::R13: pnpm test:integration ejecuta
  los *.integration.test.ts contra Postgres` (+aserción `< 30 s`);
  `apps/api/.../postgres-database-health-probe.test.ts::R13: la sonda rechaza
  connectionString vacía sin abrir conexiones` — commits `fee7361`, `6f99d93`.

## Decisiones de diseño

- `throw` en el constructor en vez de devolver `down`: una URL vacía es un
  error de configuración, no un estado de salud; devolver `down` enmascararía
  el fallo y seguiría abriendo el pool (la fuga).
- No se tocó `Pool`/`close()`: el `end()` existente es correcto para todos los
  usos reales; el problema era crear el pool con una entrada inválida.
- Cota de 30 s (no menor): margen amplio frente a ~550 ms reales y frente a
  los ~60 s del bug; no debería flaquear en CI cargado.

## Commits

- `fee7361` fix(health): rechaza connectionString vacía sin abrir el pool (R13)
- `6f99d93` docs(conventions): quita restos de plantilla y actualiza traza de R13
- Ambos terminan con `Co-Authored-By: OpenCode <noreply@opencode.ai>`.
- No se commiteó `progress/current.md` (del leader) ni el review (untracked).

## Verificación de la entrega

Tiempos antes → después (base Postgres arriba en ambos):

| Medida | Antes | Después |
|---|---|---|
| `pnpm test` (raíz: `pnpm -r test` + tests raíz) | 63 s (`duration_ms` raíz 61036; subtest 60262 ms) | 4 s (api `duration_ms` 2429, raíz 1326; subtest 555 ms) |
| `tests/integration-scripts.test.ts` aislado | 61 s (rojo: hijo 60255 ms) | 2 s, 4/4 pass |
| `./init.sh` (test phase) | 67 s (run del reviewer) | 6 s |

`./init.sh` final: `exit 0`, duración total 8 s.

```
✅ Dependencias instaladas (0 s)
✅ Feature 'project-foundation' supera los gates para in_progress
✅ STATUS.md sincronizado con feature_list.json
⚠️  BUILD_CMD vacío en init.config.sh — se salta build
✅ Tests pasados (6 s)
⚠️  LINT_CMD vacío en init.config.sh — se salta lint
✅ Typecheck sin errores
══════════════════════════════════════════
✅ Todo verde. Listo para trabajar.
```

Cobertura: apps/api 22/22 (20 + 2 nuevos), raíz 24/24, `test:integration`
4/4 + 4/4, typecheck verde; `skipped 0` en todas las suites.

`graphify update .` ejecutado (grafo al día; el hook ya había incorporado los
cambios: "none of the 71 scanned files differ"). Consultas previas usadas:
`graphify def/callers/tests PostgresDatabaseHealthProbe`.

## Notas para el reviewer

- Verificar especialmente que el hijo sin `DATABASE_URL` sigue fallando por
  el motivo R13 (no saltarse) y no solo por el `throw`: las aserciones
  `status ≠ 0` y `skipped 0` van antes que la de tiempo y pasaron en rojo y
  en verde.
- Quedan anotadas pero fuera de alcance las observaciones 3–5 del review
  (`app.ts` vs `design.md`, `status: draft` en traceability, commits sin
  "rojo" separado): no se tocaron.
