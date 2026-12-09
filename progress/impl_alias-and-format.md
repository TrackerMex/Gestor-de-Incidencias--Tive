# impl: alias-and-format
Fecha: 2026-12-09 · Feature #23 · TIV-23 · rama `TIV-23-alias-and-format` (sale de `main` en `d05ae6d`, después de la fusión de #21)

Spec: `specs/alias-and-format/requirements.md` (`status: approved`, aprobada por el humano el 2026-12-09 con sus cinco recomendaciones: `htmlWhitespaceSensitivity: "strict"`, sin formatear Markdown ni el arnés, las dos excepciones de R8, el commit de conversión también en `.git-blame-ignore-revs` y el hook en `tooling/`). Se implementó R1–R18 tal como están redactados. No se tocó nada de «Fuera de alcance»: ni oxlint, ni cambios de estilo, de lógica o de `.gitignore`.

Herramientas: Node v26.14.0, pnpm 12.28.0, TypeScript 7.0.2 (API y raíz) y 5.8.3 (web), Vite 6.4.6, drizzle-kit 0.31.11, Svelte 5.60.2 y **oxfmt 0.82.0**. Es la que fija design §6 y era la `latest` de npm al instalarla (`pnpm view oxfmt dist-tags`).

## Commits (orden de design §11)

| # | SHA | Mensaje |
|---|---|---|
| 1 | `d4bc293` | feat(alias-and-format): alias @/ con hook de resolución para Node (R1–R7, R10) |
| 2 | `a720b80023dc021911a88efa4ce51152c9809c88` | refactor(alias-and-format): importaciones entre carpetas a @/ (R8, R9) |
| 3 | `edd91b7` | build(alias-and-format): Oxfmt con el estilo actual y scripts fmt/fmt:check (R11–R13) |
| 4 | `1a3f03fd70dc5aa85d72a08b517ee8dc07a36a99` | style(alias-and-format): formateo con oxfmt 0.82.0 (R15, R16) |
| 5 | `187b5f3` | chore(alias-and-format): fmt:check en init.sh y .git-blame-ignore-revs (R14, R17, R18) |
| 6 | (este) | docs(progress): reporte de implementación y trazabilidad completa |

Los SHA completos de los commits 2 y 4 están en `.git-blame-ignore-revs`. **La rama se tiene que fusionar con commit de fusión, sin squash ni rebase** (R17).

Cada commit se añadió por ruta, nunca con `git add -A`, `git add .` ni `git commit -a`. Antes de cada commit, `git status --porcelain` mostró `secret/` sin seguimiento. No se incluyeron `STATUS.md`, `progress/current.md` ni `progress/history.md`: tienen cambios en el árbol que no hice yo (son del leader). Siguen sin commitear.

## Línea base

`./init.sh` completo sobre `d05ae6d`, antes de cualquier cambio:

| Suite | Resultado |
|---|---|
| Instalación (`--frozen-lockfile`) | OK |
| API unitarios | 413/413 |
| Web unitarios (`node:test`) | 94/94 |
| Web e2e (Playwright) | 150 pasaron, **1 falló** y 2 no se ejecutaron |
| Raíz unitarios | 24/24 (ejecutados aparte) |
| Integración | API 181/181, web 0, raíz 4/4 (ejecutados aparte) |
| Typecheck | OK (`svelte-check`: 393 archivos, 0 errores) |

- **El fallo era previo y ajeno a #23:** `catalog-severity.spec.ts`, `EADDRINUSE` del puerto 47218 en el `startApi` del `beforeAll`. Es la intermitencia conocida de los puertos fijos dentro del rango efímero.
- **Repetí solo ese spec:** 3/3 verdes. Como `TEST_CMD` se corta al primer fallo, ejecuté aparte el resto de la cadena (raíz, integración y typecheck), todo en verde.
- **Capturas:** la suite reescribió 32 PNG, todo ruido. Son `analitica-*`, `main-*`, `detalle-tive-live`, `ui-redesign/admin-conciliacion-*`, `ui-redesign/analitica-*`, `ui-redesign/login-dialogo-expirado-320x440-light` y `ui-redesign/muro-390x844-light`. Los restauré.

**Medición de la spec repetida tras la fusión de #21:**

- **Conversión:** 683 especificadores en 196 archivos, exactamente las cifras de design §5: 614 en 178 archivos de la API, 66 en 16 `.svelte` y 3 en 2 specs.
- **Cierre web de la API:** 7 archivos antes de #23. Ahora son 8, porque se suma `test-support/alias-hook-args.ts`, que importan `db/test-helpers.ts` y `apps/web/tests/helpers/servers.ts`.
- **Formateo:** 234 archivos, +8431/−3384. Son 158 de `apps/api`, 70 de `apps/web`, 5 de `tests/` y `tooling/alias-hook.ts`. Design medía 228; la diferencia son los 6 archivos nuevos de tooling y tests de #23. No cambia ningún `.json` ni `.yaml`.

## Archivos creados
- `tooling/alias-hook.ts`: hook síncrono `module.registerHooks({ resolve })`. Si el especificador empieza por `@/` y el módulo que importa es `file:`, sube directorios hasta el `package.json` más cercano y delega en `nextResolve(<raíz>/src/<resto>)`. Memoriza la raíz por directorio y no sondea extensiones. Cualquier otro especificador pasa tal cual (R5).
- `apps/api/src/test-support/alias-hook-args.ts`: `aliasHookArgs = ['--import', <ruta absoluta del hook>]`, fuente única para los hijos de la API y de los e2e (R7).
- `tests/alias-hook.test.ts`: `R5 (#23)` (dos paquetes temporales con su `src/`) y `R7 (#23)` (hijo con `aliasHookArgs`, igualdad con `aliasHookPath` y test estático de los `spawn`/`spawnSync` con `process.execPath` en `apps/` y `tests/`).
- `tests/import-style.test.ts`: `R8 (#23)`. Incluye el extractor de especificadores (ignora las cadenas de ejemplo y los comentarios de línea), el cálculo del cierre web de la API, la regla con sus dos excepciones, un árbol de prueba que ejercita cada rama y la comprobación del repo.
- `tests/format.test.ts`: `R11 (#23)` a `R13 (#23)` y `R17 (#23)`.
- `apps/web/tests/alias-and-format.spec.ts`: `R2 (#23)` (`resolveId` de un servidor de Vite con `vite.config.ts`) y `R3 (#23)` (valor importado de `@/lib/format-mx.ts`). No abre navegador.
- `apps/api/src/db/drizzle-kit-generate.test.ts`: `R4 (#23)`. Ejecuta `drizzle-kit generate` con una copia de `drizzle.config.ts` y `out` relativo hacia una copia de `drizzle/`, y espera «No schema changes» y ningún archivo nuevo. Tiene un segundo caso con un esquema temporal `export * from '@/db/schema.ts'`.
- `.oxfmtrc.json`: la configuración de design §6 (R11, R12).
- `.git-blame-ignore-revs`: SHA completos de los commits 2 y 4, con comentarios (R17).

## Archivos modificados
- **TypeScript y Vite:**
  - `apps/api/tsconfig.json` y `apps/web/tsconfig.json`: `paths` `@/*` → `./src/*`, sin `baseUrl` (R1);
  - `tsconfig.json` raíz: `include` de `tooling/**/*.ts`;
  - `apps/web/vite.config.ts`: `resolve.alias` con `find: /^@\//` hacia la ruta absoluta de `src/`, sin usar `@/` en el propio archivo (R2).
- **Scripts:**
  - `apps/api/package.json`: `--import=../../tooling/alias-hook.ts` en `start`, `webhook:demo`, `test`, `test:integration`, `db:migrate` y `auth:seed-admin` (R6);
  - `apps/web/package.json`: lo mismo en el `node --test` de `test` y `test:integration` (R6);
  - `package.json` raíz: `oxfmt` 0.82.0 exacta y los scripts `fmt` y `fmt:check` (R11, R13);
  - `pnpm-lock.yaml`: lo regeneró `pnpm add -D -E -w oxfmt@0.82.0`. pnpm enlazó `svelte` como dependencia par (`oxfmt@0.82.0(svelte@5.60.2)`), así que **no hizo falta añadir `svelte` a la raíz**.
- **Los 14 sitios de `spawn` (R7):** ahora pasan `[...aliasHookArgs, script]`.
  - `main.boot.test.ts` ×2, `config/config.test.ts`, `main.auth.integration.test.ts` ×2, `main.operations.boot.integration.test.ts` ×2, `main.worker.integration.test.ts` ×2, `dashboard/infrastructure/dashboard-boot.integration.test.ts` y `auth/infrastructure/seed-admin.integration.test.ts`.
  - `db/test-helpers.ts` y `apps/web/tests/helpers/servers.ts` lo importan en relativo, por las excepciones de R8.
  - En `tests/integration-scripts.test.ts` es `['--import', aliasHookPath, '--test', …]`, y `tests/workspace.ts` exporta `aliasHookPath`.
  - Los tests que esperan que el hijo falle comprueban también que la salida no contiene `ERR_MODULE_NOT_FOUND`: `main.boot.test.ts`, `config.test.ts`, `seed-admin.integration.test.ts` y los dos de `integration-scripts.test.ts`.
- **Tests de #1:** en `tests/test-scripts.test.ts`, el patrón de #1 R10 pasa de `/node --test/` a `/node (--[\w-]+(=\S+)? )*--test/`, el de #1 R13. Sigue comprobando lo mismo. Se añaden `R1 (#23)` y `R6 (#23)`.
- **Detectores de la regla de dependencia (R10):**
  - `apps/api/src/architecture.test.ts` y `processing/processing-module.test.ts`: muestras `R10 (#23)` con los dos estilos. Pasaban sin cambiar el detector, porque `forbiddenReason` ya parte por `/`.
  - `tive-api/tive-api-module.test.ts`: muestras `R10 (#23)`, y `isForbidden` trata `@/` como ruta interna (`isInternal`). Era el único detector que fallaba.
- **Conversión mecánica (R8):** 196 archivos de `apps/api/src`, `apps/web/src` (`.svelte`) y `apps/web/tests`. Solo cambian especificadores.
- **Formateo (R15):** 234 archivos, solo la salida de `pnpm fmt`.
- **`init.sh` y documentación:**
  - `init.config.sh`: `LINT_CMD="pnpm fmt:check"` y su comentario actualizado (R14);
  - `tests/init-config.test.ts`: lee `LINT_CMD` y añade `R14 (#23)`;
  - `docs/conventions.md`: secciones «Importaciones y alias `@/`» (casos, dos excepciones, extensión obligatoria, hook en scripts e hijos) y «Formato (Oxfmt)» (scripts, alcance, versión, `git blame` y fusión sin squash ni rebase);
  - `docs/architecture.md`: la línea de las importaciones;
  - `AGENTS.md`: la fila de `tooling/` en el mapa.
- `specs/alias-and-format/traceability.md`: sin filas «pendiente».

## Requisitos cubiertos
- R1: `tests/test-scripts.test.ts::R1 (#23): TypeScript resuelve @/ hacia el src/ de cada app, con extensión obligatoria`, commit `d4bc293`
- R2: `apps/web/tests/alias-and-format.spec.ts::R2 (#23): Vite resuelve @/ hacia apps/web/src sin capturar los paquetes con ámbito`, commit `d4bc293`
- R3: `apps/web/tests/alias-and-format.spec.ts::R3 (#23): Playwright resuelve @/ también en importaciones de valores`, commit `d4bc293`
- R4: `apps/api/src/db/drizzle-kit-generate.test.ts::R4 (#23): drizzle-kit generate carga el esquema y no ve cambios de esquema`, commit `d4bc293`
- R5: `tests/alias-hook.test.ts::R5 (#23): el hook resuelve @/ hacia el src/ de la app que importa`, commit `d4bc293`
- R6: `tests/test-scripts.test.ts::R6 (#23): los scripts que lanzan Node sobre código de una app precargan el hook de alias`, commit `d4bc293`
- R7: `tests/alias-hook.test.ts::R7 (#23): los procesos hijos reciben el hook de forma explícita`, commit `d4bc293`
- R8: `tests/import-style.test.ts::R8 (#23): importaciones entre carpetas con @/, con sus dos excepciones`, commit `a720b80`
- R9: procedimiento de design §9 (abajo) y `./init.sh` en verde, commit `a720b80`
- R10: `apps/api/src/architecture.test.ts::R10 (#23): …`, `processing/processing-module.test.ts::R10 (#23): …` y `tive-api/tive-api-module.test.ts::R10 (#23): …`, commit `d4bc293`
- R11: `tests/format.test.ts::R11 (#23): .oxfmtrc.json conserva el estilo actual y oxfmt está fijado`, commit `edd91b7`
- R12: `tests/format.test.ts::R12 (#23): pnpm fmt solo procesa el alcance del formateo`, commit `edd91b7`
- R13: `tests/format.test.ts::R13 (#23): pnpm fmt formatea en su sitio y pnpm fmt:check solo comprueba`, commit `edd91b7`
- R14: `tests/init-config.test.ts::R14 (#23): ./init.sh falla en su paso de lint si hay archivos sin formatear`, commit `187b5f3`
- R15: procedimiento de design §9 (abajo) y `pnpm fmt:check` en verde, commit `1a3f03f`
- R16: procedimiento de design §9 y capturas (abajo), commit `1a3f03f`
- R17: `tests/format.test.ts::R17 (#23): .git-blame-ignore-revs lista commits completos alcanzables desde HEAD`, commit `187b5f3`
- R18: `./init.sh` completo en verde (abajo), commit `187b5f3`

**Rojos comprobados.** Cada test se vio fallar antes de su implementación, con dos salvedades:

- R10 en `architecture` y `processing` y el caso «sin hook» de R5 ya pasaban por diseño.
- R3 pasó desde el principio, porque cuando lo escribí ya estaban los `paths` de R1. Su rojo lo comprobé después, al final de la sesión.

| Requisito | Rojo observado |
|---|---|
| R5 | El hook no existía. |
| R1 | Faltaba `paths`. |
| R2 | `resolveId` devolvía `undefined`. |
| R3 | Quitando temporalmente `paths` del tsconfig de la web, Playwright no carga el spec: `Cannot find package '@/lib' imported from …/apps/web/tests/alias-and-format.spec.ts`. Al restaurarlo vuelve a pasar. |
| R4 | El caso del esquema con `@/` falla si se quita `paths` del tsconfig de la API (`MODULE_NOT_FOUND`). |
| R6 | Los scripts aún no llevaban `--import`. |
| R7 | Faltaba el módulo de argumentos y después había 14 sitios sin hook. |
| R10 | `tive-api` trataba `@/` como dependencia externa. |
| R8 | 683 infracciones. |
| R11 | No había `.oxfmtrc.json`. |
| R12 | Lo comprobé quitando temporalmente `ignorePatterns`: el test lista `.md`, `.claude/`, `drizzle/`, `docs/`, `feature_list.json`, `progress/`, `secret/`, `skills-lock.json` y `specs/`. |
| R13 | Faltaban los scripts. |
| R14 | `LINT_CMD` estaba vacío. |
| R17 | No había archivo. |
| R15 | `pnpm fmt:check` terminaba con código 1 y 234 archivos sin formatear. |

## Decisiones de diseño
- **`registerHooks` funciona en este Node.** En v26.14.0, cargado con `--import` sobre un `.ts`, no emite `ExperimentalWarning`. Los subprocesos de `node --test` lo heredan por `execArgv`.
- **El hook sube directorios en vez de usar `module.findPackageJSON`.** Design §1 dejaba elegir. En Node 26.14, `findPackageJSON(<file URL>)` devuelve **la ruta del propio módulo** cuando no hay ningún `package.json` por encima, y lanza un error si el archivo no existe. Subir directorios con `existsSync` es determinista y no depende de una API de estabilidad 1.1. El comentario de cabecera lo explica.
- **Un módulo fuera de una app** (por ejemplo `tests/` de la raíz, cuyo `package.json` no tiene `src/`) resuelve hacia `<raíz>/src/…`. Como esa ruta no existe, falla con `ERR_MODULE_NOT_FOUND` nombrándola. Sin ningún `package.json`, pasa tal cual y Node falla igual que sin hook. El test comprueba que el fallo viene del módulo que importa y no de un hook ausente.
- **Excepción del test estático de R7.** El test exime solo a `tests/alias-hook.test.ts`, que lanza Node a propósito con y sin hook para probar el propio hook. El motivo está en el código.
- **Importación de `aliasHookArgs`:**
  - con `@/test-support/…` en los tests de la API que no están en `src/` raíz;
  - con `./test-support/…` en los `main.*.test.ts`, que están en `src/` y por tanto en el mismo directorio;
  - en relativo en `db/test-helpers.ts` (cierre web) y en `servers.ts` (entre apps).

  Así el commit 2 queda solo con la conversión mecánica.
- **Extractor de R8.** Usa los patrones de `architecture.test.ts`, pero solo donde `import`/`export` está en código: fuera de cadenas, plantillas y comentarios de línea, analizando cada línea. Por eso no cuentan las muestras de los tests de arquitectura ni las de R10. Lo cubre un caso del test.
- **Script de conversión.** Era de un solo uso y no se versionó (está en el directorio temporal de la sesión). Usó `ts.preProcessFile` de TypeScript 5.8.3 para tener las posiciones exactas de los especificadores reales. Dejó intactos `./`, las importaciones entre apps y el cierre web. Lo verifiqué con el test de R8 y con un recuento del diff: 683 pares de líneas `-`/`+` que, quitando el especificador, son idénticos.
- **R4.** Además de la copia de la configuración, el segundo caso usa un esquema temporal que reexporta `@/db/schema.ts`. Hoy `schema.ts` solo importa `drizzle-orm`, así que sin este caso el test no detectaría que drizzle-kit dejara de resolver `@/`. drizzle-kit aplica los `paths` del tsconfig del `cwd` (`apps/api`) también a ese archivo.
- **R12.** El árbol temporal copia `.oxfmtrc.json` y `.gitignore` del repo. Oxfmt lee el `.gitignore` del `cwd` aunque no sea un repositorio git, e ignora por su cuenta `node_modules` y los lockfiles.
- **Trazabilidad.** Las filas de R1–R10 van en el commit 3 y las de R11–R13, R15 y R16 en el commit 5. Las de R14, R17 y R18 van en este commit de cierre. Así los commits 2 y 4 se quedan puros.

## Verificación de dist/ (R9, R16)

**R9, conversión de importaciones (commit 2).**

- **Procedimiento:**
  - `git worktree add` de `d4bc293` (padre) y de `a720b80`;
  - `pnpm install --frozen-lockfile --offline` en cada uno;
  - `vite build` en `apps/web`;
  - `diff -r` de los dos `dist/`.
- **Resultado:** `diff -r` vacío; el `dist/` es idéntico byte a byte.
  - Archivos: `assets/index-bMeDqYwy.js` y `assets/index-uwu0rPzr.css` en los dos, los mismos nombres que midió design §3.
  - Huella (sha256 de la lista ordenada de sha256 de todos los archivos): `b57d8b337b1c9285de82528cf78e35ab4cb2abb0968dddc80703d041bd9928f2` en los dos.
- **Contenido del commit:** solo especificadores. Hay 683 líneas `-`/`+` emparejadas, y al normalizar el especificador no queda ninguna diferencia.

**R15, commit de formateo puro (commit 4).**

- **Procedimiento:**
  - `git worktree add <tmp> edd91b7` (el padre `<C>^`);
  - `pnpm install --frozen-lockfile --offline`;
  - `pnpm fmt`;
  - `git -C <tmp> diff --exit-code 1a3f03fd70dc…` → **0**.
- **Preparación del commit:**
  - lo preparé con exactamente la lista de archivos que cambió `pnpm fmt` (234), igual a `oxfmt --list-different` antes de formatear;
  - comprobé que el *staging* coincidía con esa lista;
  - los 234 archivos del árbol eran idénticos (`cmp`) a los del worktree formateado.
- **Después:** `pnpm fmt:check` pasa en todo el repo (423 archivos) y una segunda pasada no cambia nada.

**R16, build equivalente (commit 4).**

- **Procedimiento:** se compiló `edd91b7` y `1a3f03f`, cada uno en su worktree, con una configuración temporal no versionada: `mergeConfig(vite.config.ts, { esbuild: { minifyIdentifiers: false }, build: { outDir: <propio> } })`.
- **CSS:** `index-uwu0rPzr.css` es idéntico (`cmp`). Las fuentes también lo son.
- **`index.html`:** solo cambia el nombre del JS (`index-QlD3EtH2.js` → `index-CEUXwcdt.js`).
- **JS normalizado:** colapsé los espacios y partí por `;`. Hay 4082 sentencias en los dos, y la única distinta es la 1179 (plantillas de `Admin.svelte`). Al nivel de carácter son exactamente 4 cambios, todos de delimitador `'` → `` ` `` en dos plantillas `from_html`. esbuild usa una plantilla cuando el texto pasa a llevar un salto de línea:
  - sección `sec-catalogo`: «…Si la prueba en vivo (#4)…» pasa a «…Si la prueba en⏎␣␣…vivo (#4)…»;
  - tarjeta `recon-card`: «…recupera las que falten. Queda en la auditoría…» pasa a «…recupera las que falten.⏎␣␣…Queda…».

  En HTML ese salto con sangría se ve como un espacio (los textos no usan `white-space: pre*`). Ningún nodo del DOM se añade ni desaparece. Coincide con lo que midió design §7 con `"strict"`.

## Capturas

Ninguna captura cambió por #23, y **no hay PNG en ningún commit**. Antes de cada commit restauré `apps/web/tests/screenshots` con `git checkout`. Comparé cada PNG reescrito con su versión de `HEAD` con ImageMagick: píxeles distintos, delta máximo y región.

- **Línea base (sin cambios):** 32 PNG reescritos por ruido (lista arriba).
- **Árbol formateado (antes del commit 4):** 37 PNG reescritos. 31 están en la lista de la línea base. Los otros 6:

  | Captura | Diferencia | Causa |
  |---|---|---|
  | `admin-claro.png` | 21 px, delta máximo 1/255, franja de 6×32 px | Antialiasing; no hay texto ni maquetación desplazados |
  | `cierre-guiado-claro.png` | 25 px, delta 1/255, franja de 6×103 px | Antialiasing, en la misma franja que la versión oscura |
  | `cierre-guiado-oscuro.png` | 21 px, delta 1/255, franja de 6×103 px | Antialiasing; #21 ya la registró como ruido (`progress/impl_console-triage-fixes.md`) |
  | `muro-claro.png` | 10 px, delta < 1/255 | Antialiasing |
  | `ui-redesign/muro-1024x768-light.png` | Región del mapa (627×245) | Teselas desplazadas o sin cargar y el marcador sin pintar (las revisé recortadas) |
  | `ui-redesign/muro-390x844-dark.png` | Región del mapa (330×224) | Teselas desplazadas o sin cargar y el marcador sin pintar (las revisé recortadas) |

  Las diferencias de `ui-redesign/admin-conciliacion-*` son el texto de la hora de «Última ejecución», que ya aparecía en la línea base.
- **Ejecución final (`187b5f3`):** 32 PNG reescritos. 31 están en la lista de la línea base. El otro es `ui-redesign/muro-390x844-dark.png`, en la misma región del mapa: es ruido de teselas.

El DOM y el CSS no cambian (R16), así que no hay ninguna captura que el humano tenga que revisar por #23.

## Verificación de la entrega

`./init.sh` sin argumentos sobre el árbol de `187b5f3`: **exit 0, 6 min 29 s**. Este commit de cierre solo añade Markdown fuera del alcance del formateo.

```
→ Verificando entorno...            ✅ node, pnpm, docker, graphify · ✅ DATABASE_URL definida
→ Instalando dependencias...        ✅ Dependencias instaladas (0 s)  (pnpm install --frozen-lockfile)
→ Verificando coherencia del harness ✅ (⚠️ Feature en progreso: alias-and-format)
→ Ejecutando tests...
   apps/api test:              ℹ tests 429 · pass 429 · fail 0
   apps/web test (node:test):  ℹ tests 94 · pass 94 · fail 0
   apps/web test (Playwright): 156 passed (5.5m)
   raíz tests/:                ℹ tests 50 · pass 50 · fail 0
   apps/web test:integration:  ℹ tests 0
   apps/api test:integration:  ℹ tests 181 · pass 181 · fail 0
   raíz *.integration.test.ts: ℹ tests 4 · pass 4 · fail 0
✅ Tests pasados (384 s)
→ Lint...
$ oxfmt --check
All matched files use the correct format.
Finished in 571ms on 423 files using 16 threads.
✅ Lint sin errores
→ Typecheck...
apps/web typecheck: COMPLETED 395 FILES 0 ERRORS 0 WARNINGS 0 FILES_WITH_PROBLEMS
✅ Typecheck sin errores
✅ Todo verde. Listo para trabajar.
  Features: 20/23 completadas | 0 pendientes
```

**`./init.sh` en cada commit:**

| Commit | Resultado |
|---|---|
| 1 `d4bc293` | Exit 1 por `EADDRINUSE` en el `beforeAll` de `r7-list.spec.ts` (puerto 57212, `startWeb`). 152 e2e pasaron, 1 falló y 3 no se ejecutaron. Al repetir solo `r7-list.spec.ts`: 4/4. El resto de la cadena, ejecutado aparte, en verde: raíz 36/36, integración 181/0/4 y typecheck. |
| 2 `a720b80` | Exit 0 (6 min 24 s): API 429, web 94, e2e 156, raíz 40, integración 181/0/4 y typecheck. |
| 3 `edd91b7` | Exit 0 (6 min 32 s): raíz 47. |
| 4, árbol formateado antes de commitear | Exit 0 (6 min 36 s). |
| 5 `187b5f3` | Exit 0 (arriba), ya con el lint activo. |

**Comprobación manual de R14.** En un worktree de `1a3f03f` puse `LINT_CMD="pnpm fmt:check"` y dejé vacíos `TEST_CMD` y `TYPECHECK_CMD`, para aislar el paso de lint sin esperar 6 minutos.

- Con `apps/api/src/zz-unformatted.ts` sin formatear, `./init.sh` terminó con **exit 1** en «→ Lint...» y nombró el archivo.
- Sin ese archivo, terminó con exit 0 y «✅ Lint sin errores».
- `--harness-only` sale antes del lint, porque así está en `init.sh`; no lo cambié.

`graphify update .` ejecutado después de los cambios.

## Notas para el reviewer
- **Fusión (R17):** con commit de fusión, sin squash ni rebase. Si no, `.git-blame-ignore-revs` apuntará a commits que no están en `main` y `tests/format.test.ts::R17` fallará allí.
- **Procedimientos de §9:** repite R9, R15 y R16. Los comandos exactos están arriba; para R16 hace falta la configuración temporal con `minifyIdentifiers: false`.
- **Intermitencia `EADDRINUSE` de los e2e:** apareció en la línea base (`catalog-severity`) y en el commit 1 (`r7-list`). Al repetir el spec pasa. Es previa a #23: los puertos fijos caen dentro del rango efímero de Linux (32768–60999).
- **`secret/` sigue sin seguimiento**, y `.gitignore` sigue ignorando `secrets/` y no `secret/`. Corregirlo está fuera de alcance; lo aviso para el humano. `ignorePatterns` de Oxfmt excluye `secret/`.
- **Archivos del arnés sin commitear:** `STATUS.md`, `progress/current.md` y `progress/history.md` tienen cambios en el árbol que no son míos y que no he commiteado.
- **Conteo de tests de la API (413 → 429):** el +16 sale de filtrar por `#23`.
  - 9 de `architecture.test.ts`: sus 3 tests de R10 cuentan 3 veces, porque `auth-module.test.ts` y `alert-catalog-module.test.ts` importan ese archivo y registran también sus `describe`, igual que ya pasaba con #1 R8.
  - 5 de R10 en `processing` y `tive-api`.
  - 2 de R4.
- **Disposición del marcado `.svelte`:** con `htmlWhitespaceSensitivity: "strict"`, el marcado largo queda con cierres del estilo `><span …` y `</div\n>`. Es lo aceptado en la pregunta 1; la legibilidad se revisa en #22.
