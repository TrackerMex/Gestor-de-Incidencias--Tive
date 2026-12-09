---
feature: "alias-and-format"
status: draft        # draft | approved
tags: [harness, spec]
---

# Diseño — [[alias-and-format]]

> Ver [[requirements]] para los requisitos que este diseño implementa y
> [[../../docs/architecture|architecture]] para las reglas de capas del proyecto.
> Es una feature de herramientas: no toca `domain/` ni `application/`, ni la lógica de `infrastructure/` ni de la web.

## 0 · Cómo se midió

Las cifras de esta spec se midieron el 2026-12-09 sobre una copia del árbol de trabajo, con #21 en curso y sin `secret/`. La copia estaba en el directorio temporal de la sesión, con sus dependencias instaladas desde el lockfile y `oxfmt@0.82.0` añadido solo allí. En el repo no se instaló nada.

- **Herramientas:** Node v26.14.0, pnpm 12.28.0, TypeScript 7.0.2 (API y raíz) y 5.8.3 (web), svelte-check 4.7.9, Vite 6.4.6, Playwright 1.65.2, drizzle-kit 0.31.11, Svelte 5.60.2 y oxfmt 0.82.0 (la última publicada, del 2026-12-07).
- **Las cifras cambiarán un poco** cuando #21 se fusione. El implementer las vuelve a medir y las anota en `progress/impl_alias-and-format.md`.

## Decisiones técnicas

### 1 · Hook de resolución de `@/` para Node (R5)

Node 26 ejecuta TypeScript con eliminación de tipos, pero no resuelve `@/`: sus importaciones de subruta nativas exigen el prefijo `#`. Hace falta un hook de resolución.

- **Archivo:** `tooling/alias-hook.ts` en la raíz, un único hook para las dos apps (pregunta 5). Es ESM, porque el `package.json` raíz tiene `"type": "module"`, y Node lo ejecuta con la misma eliminación de tipos que el resto del código.
- **API:** `module.registerHooks({ resolve })` de `node:module`. Son hooks síncronos y en el mismo hilo, añadidos en v23.5.0/v22.15.0 y con estabilidad «1.2 - Release candidate» desde v25.4.0/v24.13.1, según la documentación oficial (<https://nodejs.org/api/module.html>). Se comprobó en Node v26.14.0 que funciona cargado con `--import` sobre un archivo `.ts`, sin avisos `ExperimentalWarning`.
- **Regla.** Si el especificador empieza por `@/` y `context.parentURL` es una URL `file:`, se localiza la raíz del paquete del módulo que importa (el `package.json` más cercano) y se delega en `nextResolve(<raíz>/src/<resto>, context)`. Cualquier otro especificador pasa tal cual a `nextResolve(specifier, context)`.
  - **Raíz del paquete:** se obtiene con `module.findPackageJSON(parentURL)` (estabilidad 1.1, añadido en v23.2.0) o subiendo directorios. Si la API cambiara, el hook sube directorios por su cuenta.
  - **Validaciones de Node:** al delegar en `nextResolve`, se conservan las comprobaciones normales de Node, como la existencia del archivo y el formato. Así un destino inexistente da `ERR_MODULE_NOT_FOUND` con la ruta resuelta.
  - **Sin `shortCircuit`:** no hace falta, porque siempre se llama a `nextResolve`.
- **Sin sondeo de extensiones ni hook `load`.** El especificador ya lleva `.ts`, igual que las importaciones relativas con `nodenext`.
- **Por qué depende del módulo que importa y no de una raíz fija.** Un solo archivo sirve para las dos apps con la misma semántica que los `paths` de cada `tsconfig`. Si una app cargara un módulo de la otra (como hacen los e2e con helpers de la API), cada uno resuelve `@/` hacia su propio `src/`. Es la semántica de las importaciones `#/` nativas, por paquete.
- **Coste:** una búsqueda de `package.json` por cada importación `@/`. Se puede memorizar por directorio.

### 2 · Cómo se carga el hook (R6, R7)

- **Scripts:** cada `node` que ejecuta código de una app añade `--import=../../tooling/alias-hook.ts` (relativo al directorio del paquete, que es el `cwd` de `pnpm -r`).
  - **Forma con `=`:** encaja en el patrón de #1 R13 (`node (--[\w-]+(=\S+)? )*--test`).
  - **`node --test`:** pasa `--import` a cada subproceso de test a través de `execArgv`. Comprobado: un test hijo resolvió `@/` sin más.
- **Procesos hijos (R7).** `spawn(process.execPath, [script])` **no** hereda `execArgv`. Comprobado: el hijo falla con `ERR_MODULE_NOT_FOUND`. Además, casi todos los sitios usan un entorno limpio (`env: { PATH, … }`), así que `NODE_OPTIONS` tampoco llegaría. Cada sitio pasa los argumentos de forma explícita, `[...aliasHookArgs, script]`.
- **Fuente única de los argumentos:**
  - **API y e2e:** `apps/api/src/test-support/alias-hook-args.ts` exporta `aliasHookArgs = ['--import', <ruta absoluta del hook>]`. La ruta se calcula con `fileURLToPath(new URL('../../../../tooling/alias-hook.ts', import.meta.url))`; es una ruta y no una importación. Los tests de la API lo importan con `@/test-support/alias-hook-args.ts`. `db/test-helpers.ts` y `apps/web/tests/helpers/servers.ts` lo importan con ruta relativa, por las excepciones de R8.
  - **Raíz:** `tests/workspace.ts` exporta `aliasHookPath`.
- **Comprobación del medio (2026-12-09).** Tras convertir la API en la copia, 410 de 413 tests unitarios pasaron con el hook. Los 3 que fallaron eran exactamente los que lanzan `main.ts` sin hook (`main.boot.test.ts` ×2 y `config.test.ts`). Con los argumentos explícitos pasaron los 14 de esos dos archivos.

**Inventario de invocaciones de Node**

| Invocación | ¿Código de una app? | ¿Hook? | Cómo |
|---|---|---|---|
| API `start` (`src/main.ts`) | sí | sí | `--import=` en el script |
| API `webhook:demo` (`verification/webhook-live-send.ts`) | sí; hoy sin importaciones internas | sí, por uniformidad | `--import=` en el script |
| API `test` (`node --test`) | sí | sí | `--import=` en el script; los subprocesos lo heredan |
| API `test:integration` | sí | sí | ídem |
| API `db:migrate` (`db/migrate.ts`) | sí; hoy sin importaciones internas | sí, por uniformidad | `--import=` en el script |
| API `auth:seed-admin` (`auth/infrastructure/seed-admin.ts`) | sí; importa `db/` y `config/` | sí | `--import=` en el script |
| Web `test`, parte `node --test 'src/**/*.test.ts'` | sí; hoy solo usa `./` | sí, por uniformidad | `--import=` en el script |
| Web `test`, parte `playwright test` | carga specs y helpers | no | Playwright resuelve con los `paths` del `tsconfig` (§3) |
| Web `test:integration` (`node --test`, hoy sin archivos) | sí | sí | `--import=` en el script |
| Web `dev`, `build`, `preview` y `pretest` (Vite) | — | no | `resolve.alias` (§3) |
| Raíz `test` y `test:integration` (`node --test 'tests/**'`) | no: `tests/` no es una app | no | — |
| Hijo `src/main.ts` en `main.boot.test.ts` (×2), `config/config.test.ts`, `main.auth.integration.test.ts` (×2), `main.operations.boot.integration.test.ts` (×2), `main.worker.integration.test.ts` (×2) y `dashboard/infrastructure/dashboard-boot.integration.test.ts` | sí | sí | `aliasHookArgs` |
| Hijo `seed-admin.ts` en `auth/infrastructure/seed-admin.integration.test.ts` | sí | sí | `aliasHookArgs` |
| Hijo `migrate.ts` en `db/test-helpers.ts` (`runDbMigrate`) | sí | sí | `aliasHookArgs`, importado en relativo (cierre web) |
| Hijo `main.ts` de la API en `apps/web/tests/helpers/servers.ts` (`startApi`), dentro del worker de Playwright | sí | sí | `aliasHookArgs`, importado en relativo (excepción entre apps) |
| Hijo `node --test` de la sonda en `tests/integration-scripts.test.ts` | sí, un test de la API | sí | `['--import', aliasHookPath, …]` |
| `drizzle-kit` | carga `schema.ts` con su propio cargador | no | lee los `paths` de `apps/api/tsconfig.json` (§3) |
| `tsc`, `svelte-check` y `oxfmt` | no ejecutan código de las apps | no | — |

**Falso verde que hay que evitar.** Las importaciones `import type` se borran al eliminar tipos y nunca se resuelven. Por eso un hijo sin hook puede funcionar por casualidad: hoy es el caso de la sonda de `integration-scripts.test.ts` y de las tres importaciones de tipos de los specs. Al revés, un test que espera que el hijo **falle** puede pasar porque falta el hook. Por eso R7 exige comprobar que la salida no contiene `ERR_MODULE_NOT_FOUND`, y R3 exige importar un valor.

### 3 · TypeScript, svelte-check, Vite, Playwright y drizzle-kit (R1–R4)

- **`paths` en el `tsconfig.json` de cada app**, no en `tsconfig.base.json`. `paths` se resuelve respecto al `tsconfig` que lo declara, así que en la base apuntaría a `src/` de la raíz. No se usa `baseUrl`, obsoleto desde TS 6.
  - Comprobado: TS 7.0.2 (`tsc` de la API) y TS 5.8.3 (`tsc` y `svelte-check` de la web) aceptan `"paths": { "@/*": ["./src/*"] }` con `nodenext` y `allowImportingTsExtensions`.
  - Sin la extensión `.ts`, TS 7 da `TS2307` (R1).
  - Con la web convertida, `svelte-check` terminó con 0 errores en 393 archivos.
- **Conflicto entre apps (excepción 2 de R8).** El `tsconfig.json` de la web incluye `tests/**/*.ts`, y esos specs importan `../../api/src/db/test-helpers.ts`, `…/scrypt-password-hasher.ts` y `…/postgres-reconciliation-lock.ts`. TypeScript aplica un solo `paths` a todo el programa, así que dentro del typecheck de la web un `@/` de esos archivos de la API se resolvería a `apps/web/src`.
  - Comprobado con TS 5.8.3: `TS2307` en `scrypt-password-hasher.ts` al pasarlo a `@/auth/domain/auth-ports.ts`.
  - Por eso el cierre web de la API conserva las importaciones relativas. Hoy son siete archivos, y solo dos tienen importaciones entre carpetas.
  - El test de R8 calcula el cierre en cada ejecución, así que sigue siendo correcto si los e2e importan más archivos de la API.
- **Vite (R2):** en `apps/web/vite.config.ts`, `resolve.alias: [{ find: /^@\//, replacement: <ruta absoluta de apps/web/src/> }]`. La expresión regular evita capturar `@fontsource/…` y los demás paquetes con ámbito.
  - Comprobado: con los 16 componentes convertidos, `vite build` produjo un `dist/` **idéntico byte a byte** al original, con `index-bMeDqYwy.js` e `index-uwu0rPzr.css`.
- **Playwright (R3):** 1.65.2 resuelve `@/` con los `paths` de `apps/web/tsconfig.json`, también en importaciones de valores. Se comprobó con un spec de prueba. No necesita configuración.
- **drizzle-kit (R4):** 0.31.11 resuelve `@/` con los `paths` de `apps/api/tsconfig.json`.
  - Comprobado con un esquema de prueba que importaba `@/db/…`.
  - Hoy `schema.ts` solo importa `drizzle-orm`, y `generate` contra una copia de `drizzle/` responde «No schema changes, nothing to migrate».
  - `drizzle.config.ts` no cambia.
  - drizzle-kit antepone `./` a `out`, así que el test de R4 debe pasarle una ruta **relativa** al `cwd`.
- **`tsconfig.json` de la raíz:** añade `tooling/**/*.ts` a `include` para que `pnpm typecheck` compruebe el hook.

### 4 · Comprobaciones de importaciones (R8, R10)

- **Test nuevo de R8, `tests/import-style.test.ts`.**
  - **Qué recorre:** `apps/api/src`, `apps/web/src` y `apps/web/tests`. Extrae los especificadores con los mismos patrones de `architecture.test.ts`, en `.ts` y en los bloques `<script>` de `.svelte`.
  - **Qué informa:** toda importación `../` que apunte al `src/` de la misma app y toda `../../` que no sea entre apps. Exceptúa el cierre web de la API, que calcula siguiendo las importaciones relativas desde `apps/web/tests`, y además informa de cualquier `@/` dentro del cierre.
  - **Cadenas de ejemplo:** no cuentan las cadenas dentro de los tests de arquitectura, como `"export { X } from '../infrastructure/x.ts';"`. El test las excluye: o bien analiza solo líneas que empiezan por `import`/`export` fuera de literales, o bien excluye por nombre los archivos de muestra. La opción concreta queda para el implementer.
- **Detectores de la regla de dependencia (R10).** `forbiddenReason` ya detecta `@/x/infrastructure/y.ts`, porque parte el especificador por `/`. Lo que hay que hacer:
  - añadir muestras `@/` a sus tests;
  - en `tive-api-module.test.ts`, que `isForbidden` no trate `@/…` como dependencia externa;
  - en `processing-module.test.ts`, que tiene su propia copia de los patrones, añadir las mismas muestras;
  - mantener las comprobaciones de `alert-catalog-module.test.ts` (`drizzle`) y de los tests que buscan `tive-api` en el código fuente (`dashboard-read.integration.test.ts` y `gap-detector.test.ts`). Siguen funcionando con `@/tive-api/…`.

### 5 · Conversión de importaciones (R8, R9)

- **Medición.** En la API, 614 especificadores en 178 archivos. Unos 66 en 16 componentes `.svelte`, todos `../lib/…` y `../components/…` desde `pages/` y `components/`. Tres en dos specs (`../src/lib/…`). Los `.ts` de `apps/web/src` no tienen importaciones `../`, y la API no tiene ninguna `../../../`.
- **Herramienta.** Un script de un solo uso convierte cada especificador `../…` que, resuelto desde su archivo, cae dentro del `src/` de la misma app. Lo sustituye por `@/` más la ruta relativa a `src/` y conserva la extensión.
  - Cubre las importaciones estáticas, las dinámicas, los re-exports y las `import type`.
  - No toca `./`, las importaciones entre apps, el cierre web, las rutas calculadas con `new URL`/`path` ni las cadenas de ejemplo.
  - El script no se versiona. Su resultado se valida con R8 y R9.
- **Commit de conversión.** Solo especificadores: es el que va en `.git-blame-ignore-revs` si se aprueba la pregunta 4. Los cambios de R10 y de los sitios de `spawn` van en el commit anterior (§11), para que este commit sea solo mecánico.

### 6 · Oxfmt: configuración (R11)

`oxfmt` va como `devDependency` exacta de la raíz (hoy `0.82.0`). Es pre-1.0 y su salida puede cambiar entre versiones, así que cualquier actualización será un commit propio con su reformateo.

```jsonc
// .oxfmtrc.json (raíz)
{
  "$schema": "./node_modules/oxfmt/configuration_schema.json",
  "printWidth": 120,
  "singleQuote": true,
  "semi": true,
  "trailingComma": "all",
  "sortPackageJson": false,
  "svelte": true,
  "htmlWhitespaceSensitivity": "strict",
  "ignorePatterns": ["**/*.md", ".claude/", "docs/", "specs/", "progress/", "secret/", "graphify-out/",
                     "feature_list.json", "skills-lock.json", "apps/api/drizzle/"]
}
```

- **Por defecto:** el resto queda como viene. `tabWidth 2`, `useTabs false`, `arrowParens "always"`, `bracketSpacing true`, `objectWrap "preserve"`, `quoteProps "as-needed"`, `insertFinalNewline true`, `sortImports` y `sortTailwindcss` desactivados, y en `.svelte` `indentScriptAndStyle true` y el orden de secciones por defecto.
- **`singleQuote` también se aplica al CSS.** En `app.css` cambian unas 21 líneas de `"…"` a `'…'`, como `@import 'tailwindcss'` y `[data-theme='dark']`. Los `<style>` de los `.svelte` ya usan comillas simples. El CSS generado no cambia (§9).
- **Svelte:** Oxfmt formatea `.svelte` con `prettier-plugin-svelte`, que necesita el paquete `svelte` en tiempo de ejecución y no lo incluye. Con pnpm, `oxfmt` lo enlazó como dependencia par opcional (`oxfmt@0.82.0_svelte@5.60.2`), la misma versión de la web. Si no se enlazara, se añade `svelte` a las `devDependencies` de la raíz con la misma versión (ver riesgos).

**Variantes medidas** sobre el alcance de R12: archivos cambiados y líneas añadidas y quitadas.

| Variante (sobre printWidth 120 + singleQuote) | Archivos | Líneas | Decisión |
|---|---|---|---|
| `trailingComma: "all"` (defecto) | 230 | +8422 / −3393 | **elegida** |
| `trailingComma: "es5"` | 257 | +8811 / −3787 | descartada |
| `trailingComma: "none"` | 320 | +9865 / −4847 | descartada |
| `objectWrap: "collapse"` | 248 | +8465 / −3768 | descartada |
| `svelte.indentScriptAndStyle: false` | 230 | +11568 / −6545 | descartada |
| `sortPackageJson: false` | 228 | +8402 / −3373 | **elegida**: no reordena `package.json` (2 archivos menos) |
| + `htmlWhitespaceSensitivity: "strict"` | 228 | +8357 / −3364 | **recomendada** (pregunta 1) |
| `printWidth: 140` / `160` | 225 / 235 | +6576 / +5762 | no aplica: el humano fijó 120 |

- **Por qué el diff es grande.** Hoy hay 677 líneas `.ts`, 200 `.svelte` y 7 de `app.css` de más de 120 columnas, y hay que partirlas. Además, Oxfmt (como Prettier) despliega en varias líneas las reglas CSS escritas en una: `@media (…) { :root { … } }` y los `<style>` compactos de cada componente. Esa expansión es la mayor parte del diff de `.svelte` y `app.css`.
- **Reparto del diff con la configuración recomendada:** 156 archivos de `apps/api`, 70 de `apps/web` y 2 de `tests/`. Ningún `.json` ni `.yaml` cambia: `tsconfig*`, `pnpm-workspace.yaml` y `docker-compose.yml` ya estaban formateados. `oxfmt --check` tarda unos 0,7 s en todo el alcance, y una segunda pasada no cambia nada.

### 7 · Svelte y los espacios en blanco (R16, pregunta 1)

Se compiló la web antes y después de formatear y se comparó (§9):

| `htmlWhitespaceSensitivity` | CSS generado | JS generado |
|---|---|---|
| `"css"` (defecto de Prettier) | idéntico | 68 sentencias distintas. Hay nodos de texto nuevos entre elementos: `…</span> <div class="cell-value">…` y `sibling(child(td), 2)` en `AuditLogView`, `Admin`, etc. |
| `"strict"` | idéntico | solo espacios dentro de textos (salto de línea y sangría ↔ un espacio), por ejemplo «…si la prueba en vivo…» o el aviso `aria-live` de alta nueva. El DOM conserva su estructura |
| `"ignore"` | idéntico | más diferencias que `"css"` |

En HTML, un salto de línea con sangría dentro de un texto se ve igual que un espacio, salvo con `white-space: pre*`, que estos textos no usan. Con `"strict"` se puede demostrar R16 comparando el build. Con `"css"` habría que comparar capturas, y hoy los tests las sobrescriben (lo resolverá #22).

### 8 · Alcance, scripts e `init.sh` (R12–R14)

- **Scripts del `package.json` raíz:** `"fmt": "oxfmt"` y `"fmt:check": "oxfmt --check"`, sin rutas. El alcance lo define la configuración, así que el CLI y la integración con el editor coinciden.
  - **Lo que ya ignora Oxfmt:** respeta `.gitignore` (lo que cubre `dist/`, `test-results/` y `graphify-out/`), ignora `node_modules`, `.git` y los lockfiles, y no formatea lo que `ignorePatterns` excluye aunque se le pase de forma explícita (<https://oxc.rs/docs/guide/usage/formatter/ignore-files.html>).
  - **`ignorePatterns` explícitos:** aun así, `secret/` y `graphify-out/` se listan ahí, porque `secret/` no está en `.gitignore`.
- **Dentro del alcance:** `.ts`, `.svelte`, `.css`, `.js`, `.json`, `.yaml`/`.yml` y `.html` de `apps/` (menos `drizzle/`), `tests/`, `tooling/` y la configuración de la raíz. Oxfmt también formatea Markdown, YAML, TOML y otros si no se excluyen; R12 fija la lista.
- **`init.config.sh`:** `LINT_CMD="pnpm fmt:check"`. Se actualiza el comentario que dice que el lint queda fuera de alcance. `init.sh` ya ejecuta `LINT_CMD` con `set -e` después de los tests. No se cambia el orden.

### 9 · Procedimientos de verificación (R9, R15, R16)

Se ejecutan fuera del repo, en un `git worktree` temporal o en una copia en el directorio temporal de la sesión. Nada de esto se versiona. El resultado se registra en `progress/impl_alias-and-format.md`.

- **R9 — `dist/` idéntico.** Se ejecuta `pnpm --filter @tive/web exec vite build` en el commit padre y en el de conversión y se compara con `diff -r` de las dos copias de `apps/web/dist`. El resultado esperado es vacío; en la medición del 2026-12-09 lo fue.
- **R15 — el commit de formateo es solo la salida del formateador.** Con `<C>` como el commit de formateo:
  - `git worktree add <tmp> <C>^`;
  - `pnpm install --frozen-lockfile --offline` en `<tmp>`;
  - `pnpm fmt`;
  - `git -C <tmp> diff --exit-code <C>`, que debe terminar con 0;
  - `git worktree remove <tmp>`.
- **R16 — build equivalente.**
  1. En el commit padre y en `<C>` se compila con una configuración temporal no versionada. Combina `vite.config.ts` con `esbuild: { minifyIdentifiers: false }` y un `outDir` propio. Hace falta porque la minificación renombra los identificadores según la frecuencia de caracteres, y cualquier cambio en un texto cambia todos los nombres.
  2. El CSS (`assets/index-*.css`) se compara con `cmp`, y debe ser idéntico.
  3. El JS se normaliza colapsando cada secuencia de espacios en blanco en un solo espacio, se parte por `;` y se compara con `diff`.
  4. Toda diferencia que quede debe ser de espacios dentro de un texto o una plantilla, o el cambio de delimitador de una cadena (`'…'` ↔ `` `…` ``) que hace esbuild cuando el texto pierde un salto de línea. Se lista en el registro.

  Con `"strict"` quedó una sola diferencia de ese tipo, en `Admin.svelte`. Con `"css"` quedaron 68.

### 10 · `.git-blame-ignore-revs` (R17)

- **Contenido:** el archivo de la raíz lista, con un comentario por bloque, el SHA completo del commit de formateo y, si se aprueba la pregunta 4, el del commit de conversión.
- **Quién lo usa:** GitHub lo aplica solo. En local, cada persona ejecuta una vez `git config blame.ignoreRevsFile .git-blame-ignore-revs`. Se documenta en `docs/conventions.md`; no se automatiza.
- **Fusión:** con commit de fusión (`Merge branch 'TIV-23-alias-and-format'`), como las features anteriores. Un squash o un rebase cambiaría los SHA y el archivo apuntaría a commits que no están en `main`.
- **Test de R17:** comprueba la sintaxis y que cada SHA es un commit alcanzable desde `HEAD`, con `git cat-file -t` y `git merge-base --is-ancestor`. Funciona en la rama y en `main` después de la fusión. En un clon superficial fallaría; hoy el proyecto no tiene CI.

### 11 · Orden de commits

Cada commit deja `./init.sh` en verde. El paso de lint solo se activa cuando el repo ya está formateado.

1. **`feat(alias-and-format): alias @/ con hook de resolución para Node (R1–R7, R10)`**
   - Contenido: `tooling/alias-hook.ts` y su test, `paths` en los dos `tsconfig`, `include` del `tsconfig` raíz, `resolve.alias` de Vite, `--import=` en los scripts, `aliasHookArgs`/`aliasHookPath` y los 14 sitios de `spawn` (12 en la API, 1 en los e2e y 1 en la raíz).
   - Tests: los de tooling de R1, R5, R6 y R7, `apps/web/tests/alias-and-format.spec.ts` (R2 y R3), el test de drizzle-kit de R4 y las muestras `@/` de los detectores (R10). Se adaptan los patrones de #1 R10 y R13.
   - Aún no se convierte ninguna importación de producción.
2. **`refactor(alias-and-format): importaciones entre carpetas a @/ (R8, R9)`**
   - Contenido: el test de R8 (rojo con unas 680 infracciones) y la conversión mecánica que lo pone en verde.
   - Verificación: procedimiento de R9.
3. **`build(alias-and-format): Oxfmt con el estilo actual y scripts fmt/fmt:check (R11–R13)`**
   - Contenido: `oxfmt` (y `svelte` en la raíz si hiciera falta), lockfile, `.oxfmtrc.json`, scripts y tests de R11–R13.
   - Sin `LINT_CMD` todavía.
4. **`style(alias-and-format): formateo con oxfmt 0.82.0 (R15, R16)`**
   - Contenido: solo la salida de `pnpm fmt`, añadiendo exactamente los archivos que modificó.
   - Verificación: procedimientos de R15 y R16.
5. **`chore(alias-and-format): fmt:check en init.sh y .git-blame-ignore-revs (R14, R17, R18)`**
   - Contenido: `LINT_CMD`, el test de `init-config`, `.git-blame-ignore-revs` con los SHA de 4 (y 2) y su test, y la documentación (`docs/conventions.md`, la línea de importaciones de `docs/architecture.md`, el mapa de `AGENTS.md`).

## Archivos afectados

Ninguno de `domain/` ni `application/`, salvo especificadores de importación.

- `tooling/alias-hook.ts` (nuevo): hook de resolución, tooling del repo.
- `tests/alias-hook.test.ts` (nuevo, R5 y R7), `tests/import-style.test.ts` (nuevo, R8), `tests/format.test.ts` (nuevo, R11–R13 y R17); son tests de tooling de la raíz.
- `tests/workspace.ts`: `aliasHookPath`.
- `tests/test-scripts.test.ts` y `tests/integration-scripts.test.ts`: patrones de #1 R10 y R13, comprobación del hook en los scripts (R6) y `--import` en el `spawn` de la sonda (R7).
- `tests/init-config.test.ts`: `LINT_CMD` (R14).
- `package.json` (raíz): `fmt`, `fmt:check` y `devDependencies` `oxfmt` (y `svelte` si hiciera falta).
- `pnpm-lock.yaml`: lo regenera `pnpm install`.
- `tsconfig.json` (raíz): `include` de `tooling/**/*.ts`.
- `apps/api/package.json`: `--import=` en `start`, `webhook:demo`, `test`, `test:integration`, `db:migrate` y `auth:seed-admin`.
- `apps/api/tsconfig.json`: `paths`.
- `apps/api/src/test-support/alias-hook-args.ts` (nuevo): argumentos del hook para los hijos.
- `apps/api/src/**`, en los 12 sitios de `spawn` de la API del §2: argumentos del hook.
- `apps/api/src/architecture.test.ts`, `processing/processing-module.test.ts`, `auth/auth-module.test.ts`, `alert-catalog/alert-catalog-module.test.ts` y `tive-api/tive-api-module.test.ts`: muestras `@/` y clasificación como ruta interna (R10).
- `apps/api/src/db/db-tooling.test.ts` (o un test hermano): drizzle-kit `generate` sin cambios (R4).
- `apps/api/src/**/*.ts`: conversión de especificadores (R8) y formateo (R15).
- `apps/web/package.json`: `--import=` en el `node --test` de `test` y `test:integration`.
- `apps/web/tsconfig.json`: `paths`.
- `apps/web/vite.config.ts`: `resolve.alias`.
- `apps/web/src/**/*.svelte`: conversión (R8) y formateo (R15).
- `apps/web/src/**/*.ts` y `app.css`: formateo (R15).
- `apps/web/tests/helpers/servers.ts`: argumentos del hook en `startApi` (R7).
- `apps/web/tests/*.spec.ts`: `../src/` → `@/` (R8) y formateo. Nuevo `alias-and-format.spec.ts` (R2 y R3, sin navegador).
- `.oxfmtrc.json` (nuevo) y `.git-blame-ignore-revs` (nuevo).
- `init.config.sh`: `LINT_CMD` y su comentario.
- `docs/conventions.md`, `docs/architecture.md` y `AGENTS.md`: reglas de importación y formato, configuración local de `git blame` y la carpeta `tooling/` en el mapa. El Markdown no se formatea.

## Alternativas descartadas

- **Importaciones de subruta nativas `#/` en el `imports` de cada `package.json`.** Node 26 las resuelve sin hook (comprobado) y TS 7 también, cada archivo con su propio `package.json`. Eso evitaría el hook, los argumentos en los hijos y la excepción 2 de R8. Se descartan por dos motivos: el humano eligió `@/`, y el TypeScript de la web (5.8.3, que usa `svelte-check`) no resuelve `#/` (comprobado: `TS2307`), así que habría que subirlo a TS 6. Si algún día se reconsidera, la regla del hook ya tiene esa semántica, y el cambio sería sustituir el prefijo.
- **Cargadores externos (`tsx`, `ts-node`, `esbuild-register`, `tsconfig-paths`).** Añaden una dependencia y sustituyen la eliminación de tipos nativa de Node, que es la base del proyecto (sin build). `registerHooks` resuelve el problema con unas 15 líneas sin dependencias.
- **Hooks asíncronos (`module.register`).** Se ejecutan en otro hilo, son más complejos y los hereda cada worker. Los síncronos están en «release candidate» y bastan para resolver especificadores.
- **`NODE_OPTIONS=--import=…` en los scripts.** No llega a los hijos que se lanzan con entorno limpio, que son casi todos. También se aplicaría a cualquier herramienta de Node de la cadena y depende del `cwd` de cada proceso.
- **Reenviar `process.execArgv` a los hijos.** Dentro de `node --test`, `execArgv` arrastra decenas de opciones internas del runner (`--test-isolation`, `--inspect-port`, …). Es frágil.
- **Un hook por app con raíz fija.** Duplica código y resuelve mal un módulo de una app cargado desde la otra.
- **`paths` con alternativas en la web (`["./src/*", "../api/src/*"]`).** Haría que el typecheck de la web aceptara `@/` en los archivos de la API, pero la resolución sería ambigua: dependería de qué archivo existe primero.
- **Referencias de proyecto de TypeScript.** `composite` y `allowImportingTsExtensions` solo conviven con `emitDeclarationOnly`. Sería un cambio de configuración desproporcionado.
- **Prettier o Biome.** El humano eligió Oxfmt. Oxfmt parte de la salida de Prettier: su conformidad declarada es del 99 % de archivos reales (<https://oxc.rs/docs/guide/usage/formatter.html>).
- **Formatear el Markdown y `feature_list.json`.** Ver la pregunta 2.
- **`htmlWhitespaceSensitivity` `"css"` o `"ignore"`, otras comas finales, `objectWrap: "collapse"` o `sortPackageJson: true`.** Producen más diff o cambian el DOM (§6, §7).
- **Activar `LINT_CMD` antes del formateo masivo.** Dejaría `./init.sh` en rojo entre los commits 3 y 4.

## Riesgos

- **Oxfmt es pre-1.0 (0.x).** Su salida puede cambiar entre versiones.
  - *Mitigación:* versión exacta (R11). Cualquier actualización es un commit propio con `pnpm fmt` y se añade a `.git-blame-ignore-revs` si reformatea mucho.
- **Svelte como dependencia par.** Si pnpm no enlazara `svelte` para `oxfmt`, el formateo de `.svelte` fallaría con un error que nombra `svelte/compiler`.
  - *Observado:* se enlazó (`oxfmt@0.82.0_svelte@5.60.2`).
  - *Mitigación:* `svelte` en las `devDependencies` de la raíz con la misma versión que la web.
- **`registerHooks` y `findPackageJSON`.** Su estabilidad es 1.2 (RC) y 1.1 (desarrollo activo).
  - *Mitigación:* Node fijado en `^26` en `devEngines`; el test de R5 detecta cualquier cambio de comportamiento; `findPackageJSON` se puede sustituir por un recorrido de directorios.
- **`secret/` no está en `.gitignore`**, que ignora `secrets/`. Contiene material privado sin versionar. Un `git add -A` en el commit de formateo lo añadiría.
  - *Mitigación:* R15 exige añadir solo los archivos que modificó el formateador, y `ignorePatterns` excluye `secret/`. Corregir `.gitignore` queda fuera de alcance; se avisa al humano.
- **Falsos verdes en tests que lanzan hijos** (§2).
  - *Mitigación:* R7 y R3.
- **Conflictos con otras ramas.** La conversión y el formateo tocan unos 230 archivos.
  - *Mitigación:* las precondiciones. Si aparece otra rama, se fusiona antes o se rehace después con `pnpm fmt`.
- **Squash o rebase al fusionar.** Invalidarían los SHA de `.git-blame-ignore-revs`.
  - *Mitigación:* R17 exige commit de fusión. El test lo detecta en `main`.
- **Retroalimentación lenta del lint.** `init.sh` ejecuta `LINT_CMD` después de toda la suite.
  - *Mitigación:* el implementer ejecuta `pnpm fmt:check` antes de `./init.sh`. Reordenar `init.sh` queda fuera de alcance.
- **`git blame` local.** Sin `git config blame.ignoreRevsFile`, el formateo aparece en `git blame` local.
  - *Mitigación:* documentarlo en `docs/conventions.md`.
- **Capturas.** La suite e2e regenera las capturas PNG versionadas, y algunas pueden variar por datos dependientes de la hora.
  - *Mitigación:* R16 se demuestra con el build (§9). Las capturas que cambien se listan para el humano, como en #21 R11.
