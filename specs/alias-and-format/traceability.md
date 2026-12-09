---
feature: "alias-and-format"
status: draft        # draft | approved
tags: [harness, spec]
---

# Trazabilidad — [[alias-and-format]]

| Requisito | Test (archivo::nombre) | Commit (hash + mensaje) |
|---|---|---|
| R1 | `tests/test-scripts.test.ts::R1 (#23): TypeScript resuelve @/ hacia el src/ de cada app, con extensión obligatoria` (paths sin baseUrl en `tsc --showConfig`; `@/` sin extensión hace fallar `tsc --noEmit`) | `d4bc293` feat(alias-and-format): alias @/ con hook de resolución para Node (R1–R7, R10) |
| R2 | `apps/web/tests/alias-and-format.spec.ts::R2 (#23): Vite resuelve @/ hacia apps/web/src sin capturar los paquetes con ámbito` | `d4bc293` feat(alias-and-format): alias @/ con hook de resolución para Node (R1–R7, R10) |
| R3 | `apps/web/tests/alias-and-format.spec.ts::R3 (#23): Playwright resuelve @/ también en importaciones de valores` | `d4bc293` feat(alias-and-format): alias @/ con hook de resolución para Node (R1–R7, R10) |
| R4 | `apps/api/src/db/drizzle-kit-generate.test.ts::R4 (#23): drizzle-kit generate carga el esquema y no ve cambios de esquema` | `d4bc293` feat(alias-and-format): alias @/ con hook de resolución para Node (R1–R7, R10) |
| R5 | `tests/alias-hook.test.ts::R5 (#23): el hook resuelve @/ hacia el src/ de la app que importa` | `d4bc293` feat(alias-and-format): alias @/ con hook de resolución para Node (R1–R7, R10) |
| R6 | `tests/test-scripts.test.ts::R6 (#23): los scripts que lanzan Node sobre código de una app precargan el hook de alias` (+ patrón de #1 R10 adaptado) | `d4bc293` feat(alias-and-format): alias @/ con hook de resolución para Node (R1–R7, R10) |
| R7 | `tests/alias-hook.test.ts::R7 (#23): los procesos hijos reciben el hook de forma explícita` (+ `ERR_MODULE_NOT_FOUND` descartado en `main.boot.test.ts`, `config.test.ts`, `seed-admin.integration.test.ts` e `integration-scripts.test.ts`) | `d4bc293` feat(alias-and-format): alias @/ con hook de resolución para Node (R1–R7, R10) |
| R8 | `tests/import-style.test.ts::R8 (#23): importaciones entre carpetas con @/, con sus dos excepciones` | `a720b80` refactor(alias-and-format): importaciones entre carpetas a @/ (R8, R9) |
| R9 | Procedimiento de design §9 (`diff -r` de `dist/` vacío entre `d4bc293` y `a720b80`) registrado en `progress/impl_alias-and-format.md`; suites y `./init.sh` en verde | `a720b80` refactor(alias-and-format): importaciones entre carpetas a @/ (R8, R9) |
| R10 | `apps/api/src/architecture.test.ts::R10 (#23): el detector trata @/ como una ruta interna de la app`, `processing/processing-module.test.ts::R10 (#23): …` y `tive-api/tive-api-module.test.ts::R10 (#23): …` | `d4bc293` feat(alias-and-format): alias @/ con hook de resolución para Node (R1–R7, R10) |
| R11 | `tests/format.test.ts::R11 (#23): .oxfmtrc.json conserva el estilo actual y oxfmt está fijado` | `edd91b7` build(alias-and-format): Oxfmt con el estilo actual y scripts fmt/fmt:check (R11–R13) |
| R12 | `tests/format.test.ts::R12 (#23): pnpm fmt solo procesa el alcance del formateo` | `edd91b7` build(alias-and-format): Oxfmt con el estilo actual y scripts fmt/fmt:check (R11–R13) |
| R13 | `tests/format.test.ts::R13 (#23): pnpm fmt formatea en su sitio y pnpm fmt:check solo comprueba` | `edd91b7` build(alias-and-format): Oxfmt con el estilo actual y scripts fmt/fmt:check (R11–R13) |
| R14 | `tests/init-config.test.ts::R14 (#23): ./init.sh falla en su paso de lint si hay archivos sin formatear` (+ comprobación manual de `./init.sh` con un archivo sin formatear, registrada en `progress/impl_alias-and-format.md`) | `187b5f3` chore(alias-and-format): fmt:check en init.sh y .git-blame-ignore-revs (R14, R17, R18) |
| R15 | Procedimiento de design §9 (worktree de `edd91b7` + `pnpm fmt`, `git diff --exit-code 1a3f03f` → 0) registrado en `progress/impl_alias-and-format.md`; `pnpm fmt:check` en verde (`LINT_CMD`, `tests/init-config.test.ts::R14 (#23)`) | `1a3f03f` style(alias-and-format): formateo con oxfmt 0.82.0 (R15, R16) |
| R16 | Procedimiento de design §9 (CSS idéntico con `cmp`; JS normalizado solo con 2 cambios de delimitador en plantillas de `Admin.svelte`) y capturas, registrados en `progress/impl_alias-and-format.md`; suites y `./init.sh` en verde | `1a3f03f` style(alias-and-format): formateo con oxfmt 0.82.0 (R15, R16) |
| R17 | `tests/format.test.ts::R17 (#23): .git-blame-ignore-revs lista commits completos alcanzables desde HEAD` | `187b5f3` chore(alias-and-format): fmt:check en init.sh y .git-blame-ignore-revs (R14, R17, R18) |
| R18 | `./init.sh` completo en verde sobre `187b5f3` (instalación, unitarios, integración, e2e, lint y typecheck), más los registros de R9, R15 y R16, en `progress/impl_alias-and-format.md` | `187b5f3` chore(alias-and-format): fmt:check en init.sh y .git-blame-ignore-revs (R14, R17, R18) |

Regla: el reviewer no aprueba si alguna fila queda "pendiente".
Convención de commit: `feat(<scope>): <desc> (R1,R2)`.
El implementer actualiza esta tabla tras cada commit; el reviewer la valida
al aprobar (ver [[../../docs/specs|specs]] y [[../../CHECKPOINTS|CHECKPOINTS]] C5).
R9, R15 y R16 se verifican con los procedimientos de [[design]] §9; su fila
cita el registro en `progress/impl_alias-and-format.md` además de los tests.
