---
feature: "alias-and-format"
status: draft        # draft | approved
tags: [harness, spec]
---

# Tareas — [[alias-and-format]]

> Disciplina TDD. Cada tarea corresponde a un requisito de [[requirements]] y
> tiene siempre los mismos 3 sub-items, en este orden. Los tests nombran el R-id
> con el número de la feature (`R1 (#23): …`). Ver [[design]] §11 para el orden de
> commits y §9 para los procedimientos de verificación.
>
> **Antes de empezar:** comprobar las precondiciones de [[requirements]]: #21 `done` y fusionada, rama desde `main` y ninguna otra rama de código abierta. Repetir las mediciones de [[design]] §0 y anotarlas en `progress/impl_alias-and-format.md`.

## Commit 1 — alias `@/` y hook

### R5 — el hook resuelve `@/` hacia el `src/` de la app que importa

- [ ] (1) Escribir el test que falla para R5 en `tests/alias-hook.test.ts` (`R5 (#23)`). Crea en un directorio temporal dos paquetes de prueba, cada uno con `package.json` y `src/`, y lanza Node con `--import` del hook. Cubre:
  - importación estática, dinámica y re-export;
  - cada paquete con su propio `src`;
  - un paquete con ámbito `@<scope>/…` sin cambios;
  - un destino inexistente: `ERR_MODULE_NOT_FOUND` con la ruta resuelta;
  - un módulo fuera de cualquier paquete con `src/`;
  - la ejecución sin hook, que falla.
- [ ] (2) Implementación mínima: `tooling/alias-hook.ts` con `module.registerHooks({ resolve })`, según [[design]] §1. Añadir `tooling/**/*.ts` al `include` del `tsconfig.json` raíz.
- [ ] (3) Refactor con los tests en verde: memorizar la raíz del paquete por directorio y añadir un comentario de cabecera con el porqué.

### R1 — TypeScript resuelve `@/` en las dos apps, con extensión obligatoria

- [ ] (1) Escribir los tests que fallan para R1 (`R1 (#23)`), en `tests/test-scripts.test.ts` o en un archivo hermano:
  - `tsc --showConfig` de `apps/api` y de `apps/web` contiene `paths` `@/*` → `./src/*`, sin `baseUrl`;
  - en un proyecto temporal que extiende `tsconfig.base.json` con ese `paths`, `@/x` sin extensión hace fallar `tsc --noEmit`.
- [ ] (2) Implementación mínima: `paths` en `apps/api/tsconfig.json` y `apps/web/tsconfig.json`.
- [ ] (3) Refactor con los tests en verde y `pnpm typecheck` en verde (incluye `svelte-check`).

### R2 — Vite resuelve `@/` sin capturar los paquetes con ámbito

- [ ] (1) Escribir el test que falla para R2 (`R2 (#23)`) en `apps/web/tests/alias-and-format.spec.ts`. Es un spec de Playwright sin navegador, que comparte archivo con R3. Crea un servidor de Vite con `apps/web/vite.config.ts` y comprueba con `resolveId` que `@/lib/<archivo>.ts` se resuelve a `apps/web/src/lib/` y que `@fontsource/ibm-plex-sans/400.css` no cambia.
- [ ] (2) Implementación mínima: `resolve.alias` con `find: /^@\//` en `vite.config.ts`.
- [ ] (3) Refactor con los tests en verde; `vite build` en verde.

### R3 — Playwright resuelve `@/` en importaciones de valores

- [ ] (1) Escribir el spec de humo que falla para R3 (`R3 (#23)`) en `apps/web/tests/alias-and-format.spec.ts`. Importa un valor (no un tipo) de `@/lib/…` y lo usa. Hasta R1 falla, porque no hay `paths`.
- [ ] (2) Implementación mínima: ninguna más allá de R1. Confirmar que pasa sin configuración de Playwright.
- [ ] (3) Refactor con los tests en verde.

### R4 — drizzle-kit carga el esquema y no ve cambios

- [ ] (1) Escribir el test para R4 (`R4 (#23)`) en `apps/api/src/db/` (junto a `db-tooling.test.ts`):
  - copia `apps/api/drizzle/` a un directorio temporal;
  - ejecuta `drizzle-kit generate` con una configuración temporal cuyo `out` es la copia, con ruta **relativa** al `cwd`;
  - espera «No schema changes» y ningún archivo nuevo.

  Comprobar que falla si se rompe a propósito la resolución, por ejemplo con un esquema de prueba que importe `@/` sin `paths`.
- [ ] (2) Implementación mínima: ninguna más allá de R1. drizzle-kit 0.31.11 lee los `paths` del `tsconfig`.
- [ ] (3) Refactor con los tests en verde.

### R6 — todos los scripts de Node de las apps precargan el hook

- [ ] (1) Escribir el test que falla para R6 (`R6 (#23)`) en `tests/test-scripts.test.ts`. Toda invocación de `node` en los scripts de `apps/*` incluye `--import=` con la ruta del hook; los scripts de la raíz no lo necesitan. Adaptar los patrones de #1 R10 (`/node --test/`) y R13 para admitir opciones antes de `--test`, sin cambiar lo que comprueban.
- [ ] (2) Implementación mínima: `--import=../../tooling/alias-hook.ts` en `start`, `webhook:demo`, `test`, `test:integration`, `db:migrate` y `auth:seed-admin` de la API, y en el `node --test` de `test` y `test:integration` de la web.
- [ ] (3) Refactor con los tests en verde; `pnpm test` y `pnpm test:integration` en verde.

### R7 — los procesos hijos reciben el hook de forma explícita

- [ ] (1) Escribir los tests que fallan para R7 (`R7 (#23)`):
  - un hijo lanzado con `aliasHookArgs` sobre un módulo que importa `@/` termina con 0;
  - un test estático recorre `apps/` y `tests/` y falla si alguna llamada a `spawn` o `spawnSync` con `process.execPath` no usa `aliasHookArgs`/`aliasHookPath`;
  - los tests que esperan un fallo del hijo comprueban que su salida no contiene `ERR_MODULE_NOT_FOUND`.
- [ ] (2) Implementación mínima:
  - crear `apps/api/src/test-support/alias-hook-args.ts` y `aliasHookPath` en `tests/workspace.ts`;
  - pasar los argumentos en los 14 sitios de [[design]] §2: `main.boot.test.ts` ×2, `config.test.ts`, `main.auth.integration.test.ts` ×2, `main.operations.boot.integration.test.ts` ×2, `main.worker.integration.test.ts` ×2, `dashboard-boot.integration.test.ts`, `seed-admin.integration.test.ts`, `db/test-helpers.ts`, `apps/web/tests/helpers/servers.ts` y `tests/integration-scripts.test.ts`.
- [ ] (3) Refactor con los tests en verde.

### R10 — los detectores de la regla de dependencia funcionan con `@/`

- [ ] (1) Escribir los casos que fallan para R10 (`R10 (#23)`), con muestras en los dos estilos:
  - en `architecture.test.ts`: `@/<m>/infrastructure/…` prohibido y `@/<m>/domain/…` permitido;
  - en `processing-module.test.ts`, con las mismas muestras;
  - en `tive-api-module.test.ts`: `@/tive-api/domain/…` no es una dependencia externa (hoy falla).

  Comprobar también que `@/` no se confunde con `@hono/…`.
- [ ] (2) Implementación mínima: en `isForbidden` de `tive-api-module.test.ts`, tratar `@/` como ruta interna. Ajustar los demás detectores solo si los casos lo exigen.
- [ ] (3) Refactor con los tests en verde: si conviene, reutilizar los patrones de `architecture.test.ts` en vez de mantener copias.

## Commit 2 — conversión de importaciones

### R8 — regla de importaciones con sus dos excepciones

- [ ] (1) Escribir el test que falla para R8 (`R8 (#23)`) en `tests/import-style.test.ts`:
  - recorre `apps/api/src`, `apps/web/src` (incluido el `<script>` de los `.svelte`) y `apps/web/tests`;
  - calcula el cierre web de la API siguiendo las importaciones;
  - lista las importaciones entre carpetas, las `../../` que no son entre apps y cualquier `@/` dentro del cierre;
  - no cuenta las cadenas de ejemplo de los tests de arquitectura.

  Hoy falla con unas 680 infracciones.
- [ ] (2) Implementación mínima: la conversión mecánica de [[design]] §5, con un script de un solo uso que no se versiona. Conserva `./`, las importaciones entre apps y el cierre web.
- [ ] (3) Refactor con los tests en verde: revisar a mano el diff de las cadenas de ejemplo y de los `.svelte`.

### R9 — la conversión no cambia el comportamiento

- [ ] (1) Antes de convertir, generar el `dist/` de referencia del commit padre (procedimiento de [[design]] §9) y anotar su huella en `progress/impl_alias-and-format.md`.
- [ ] (2) Tras convertir: `vite build`, `diff -r` contra la referencia (vacío) y `./init.sh` en verde. En el commit solo pueden cambiar especificadores.
- [ ] (3) Registrar el resultado en `progress/impl_alias-and-format.md`.

## Commit 3 — Oxfmt

### R11 — configuración de Oxfmt y versión fijada

- [ ] (1) Escribir el test que falla para R11 (`R11 (#23)`) en `tests/format.test.ts`. Comprueba:
  - las opciones de `.oxfmtrc.json`: `printWidth`, `singleQuote`, `semi`, `trailingComma`, `sortPackageJson`, `svelte` y `htmlWhitespaceSensitivity`, según la respuesta a la pregunta 1;
  - la lista de `ignorePatterns`;
  - la ausencia de `sortImports` y `sortTailwindcss` activos;
  - que `oxfmt` es una `devDependency` exacta de la raíz.
- [ ] (2) Implementación mínima:
  - `pnpm add -Dw --save-exact oxfmt@<versión>`;
  - `.oxfmtrc.json` de [[design]] §6;
  - comprobar que `.svelte` se formatea; si no se encuentra `svelte/compiler`, añadir `svelte` a la raíz con la versión de la web.
- [ ] (3) Refactor con los tests en verde.

### R12 — alcance del formateo

- [ ] (1) Escribir el test que falla para R12 (`R12 (#23)`). En un directorio temporal, con una copia de la configuración del repo, crea un archivo mal formateado en cada carpeta incluida y excluida de R12. `oxfmt --list-different` debe listar exactamente los incluidos.
- [ ] (2) Implementación mínima: ajustar `ignorePatterns` hasta que pase.
- [ ] (3) Refactor con los tests en verde.

### R13 — scripts `fmt` y `fmt:check`

- [ ] (1) Escribir el test que falla para R13 (`R13 (#23)`):
  - los scripts de la raíz son `oxfmt` y `oxfmt --check`;
  - sobre un archivo temporal mal formateado, `fmt:check` termina con ≠ 0, lo nombra y no lo modifica;
  - tras `fmt`, `fmt:check` termina con 0.
- [ ] (2) Implementación mínima: los dos scripts en `package.json`.
- [ ] (3) Refactor con los tests en verde.

## Commit 4 — formateo masivo (solo la salida del formateador)

### R15 — commit de formateo puro

- [ ] (1) Antes de formatear, comprobar que `pnpm fmt:check` falla y anotar el número de archivos. Es el «rojo» de este requisito.
- [ ] (2) Ejecutar `pnpm fmt` y añadir **solo** los archivos modificados (`git add -u` o la lista que da `git status`, nunca `git add -A`, por `secret/`). Hacer el commit y aplicar el procedimiento de [[design]] §9: `git diff --exit-code` vacío.
- [ ] (3) Registrar el SHA, el número de archivos y el resultado del procedimiento en `progress/impl_alias-and-format.md`.

### R16 — sin cambios de comportamiento ni de aspecto

- [ ] (1) Antes de formatear, generar el build de equivalencia del commit padre (procedimiento de [[design]] §9).
- [ ] (2) Después: CSS idéntico (`cmp`), JS normalizado con diferencias solo de espacios dentro de textos (listarlas) y `./init.sh` en verde. Si la suite e2e regenera capturas distintas, listarlas con su causa para que las revise el humano.
- [ ] (3) Registrar el resultado en `progress/impl_alias-and-format.md`.

## Commit 5 — lint en `init.sh`, blame y documentación

### R14 — `./init.sh` falla si hay archivos sin formatear

- [ ] (1) Escribir el test que falla para R14 (`R14 (#23)`) en `tests/init-config.test.ts`: `LINT_CMD` es `pnpm fmt:check`.
- [ ] (2) Implementación mínima: `LINT_CMD="pnpm fmt:check"` en `init.config.sh` y actualizar su comentario.
- [ ] (3) Refactor con los tests en verde. Comprobar a mano que, con un archivo desformateado a propósito, `./init.sh` termina con ≠ 0 en «Lint», y deshacer el cambio.

### R17 — `.git-blame-ignore-revs`

- [ ] (1) Escribir el test que falla para R17 (`R17 (#23)`) en `tests/format.test.ts`:
  - el archivo existe;
  - cada línea no comentada es un SHA de 40 caracteres hexadecimales;
  - `git cat-file -t` devuelve `commit`;
  - `git merge-base --is-ancestor <sha> HEAD` termina con 0.
- [ ] (2) Implementación mínima: el archivo con el SHA del commit 4 y, si se aprueba la pregunta 4, el del commit 2, cada uno con un comentario.
- [ ] (3) Refactor con los tests en verde. Documentar en `docs/conventions.md` el comando `git config blame.ignoreRevsFile .git-blame-ignore-revs` y que la rama se fusiona sin squash ni rebase.

### R18 — sin regresiones

- [ ] (1) Ejecutar `./init.sh` completo antes del commit 5 como referencia.
- [ ] (2) Tras el commit 5: `./init.sh` completo en verde (instalación, unitarios, integración, e2e, lint y typecheck).
- [ ] (3) Documentación y cierre:
  - en `docs/conventions.md`: cuándo usar `@/` y cuándo `./`, las dos excepciones, la extensión obligatoria, el hook en scripts e hijos, y `pnpm fmt` / `fmt:check` con su alcance;
  - en `docs/architecture.md`: la línea «imports relativos con extensión `.ts`»;
  - en `AGENTS.md`: la fila de `tooling/` en el mapa;
  - después, `graphify update .`;
  - en `progress/impl_alias-and-format.md`: las ejecuciones de `./init.sh` y los registros de R9, R15 y R16.
