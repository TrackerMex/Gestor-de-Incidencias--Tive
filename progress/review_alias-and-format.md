# review: alias-and-format (#23, TIV-23)
Fecha: 2026-12-09 12:55 CST
Rama: `TIV-23-alias-and-format` · diff revisado `d05ae6d..b743a2d`: commits `d4bc293` (alias y hook), `a720b80` (conversión), `edd91b7` (Oxfmt), `1a3f03f` (formateo), `187b5f3` (lint y blame) y `b743a2d` (reporte). `09ac496` es del leader (solo `STATUS.md` y `progress/`) y no forma parte de la revisión.
Veredicto: **APROBADO**

> En mi `./init.sh` dos specs e2e fallaron con `EADDRINUSE` en el `beforeAll`. Es la intermitencia conocida de los puertos fijos. Seguí el protocolo del leader: repetí cada spec y pasaron, y ejecuté aparte el resto de la cadena, todo en verde (ver «Output de ./init.sh»). No hubo ningún otro fallo.

## Checklist C2 — Estado coherente
- [x] Solo 1 feature in_progress: #23 (`scripts/feature-list-query count in_progress` → 1).
- [x] `progress/current.md` describe la sesión activa de #23 (implementer: done; reviewer: en curso).

## Checklist C3 — Arquitectura
- [x] domain sin imports de infrastructure. En `domain/` y `application/` solo cambian especificadores (`../` → `@/`) y formato. `architecture.test.ts`, `processing-module.test.ts`, `tive-api-module.test.ts`, `auth-module.test.ts` y `alert-catalog-module.test.ts` siguen en verde.
- [x] repositories/contratos en domain son interfaces puras. No cambia ninguno.
- [x] application depende de interfaces, no implementaciones. Sin cambios de dependencias: solo cambia el estilo del especificador.
- [x] infrastructure sin lógica de negocio. No hay cambios de lógica. El hook vive en `tooling/`, fuera de las apps.

## Checklist C4 — TDD
- [x] Cada requisito con test nombra su R-id: `R1 (#23)` y `R6 (#23)` en `tests/test-scripts.test.ts`, `R2 (#23)` y `R3 (#23)` en `apps/web/tests/alias-and-format.spec.ts`, `R4 (#23)` en `apps/api/src/db/drizzle-kit-generate.test.ts`, `R5 (#23)` y `R7 (#23)` en `tests/alias-hook.test.ts`, `R8 (#23)` en `tests/import-style.test.ts`, `R10 (#23)` en `architecture`, `processing-module` y `tive-api-module`, `R11`–`R13` y `R17 (#23)` en `tests/format.test.ts` y `R14 (#23)` en `tests/init-config.test.ts`. La spec verifica R9, R15, R16 y R18 con los procedimientos de design §9 y con `./init.sh`, y los repetí (abajo).
- [x] Los commits siguen el orden de design §11: un commit por grupo de requisitos, no uno solo. Es el criterio aceptado en revisiones anteriores. El reporte documenta el rojo de cada requisito, y comprobé por mi cuenta que R8 y los detectores de R10 fallan con casos rotos a propósito (abajo).

## Checklist C5 — Trazabilidad
- [x] `traceability.md` no tiene filas «pendiente» (la palabra solo aparece en la línea de la regla). Todos los tests citados existen, nombran su R-id y salieron en verde en mi ejecución.
- [x] Los commits siguen `<tipo>(alias-and-format): <desc> (R…)`. Los tipos `feat`, `refactor`, `build`, `style` y `chore` son los que fija design §11.

## Checklist C6 — Spec aprobada
- [x] `requirements.md` tiene `status: approved` y la casilla «Aprobado por humano (fecha: 2026-12-09)» marcada. Solo lo toca `ca24671`, el commit de la aprobación, anterior a `d4bc293`. Ningún commit de la feature modifica `requirements.md`, `design.md` ni `tasks.md`.

## Checklist C7 — Sin código huérfano
- [ ] N/A — #23 no reemplaza ningún módulo. No borra ni renombra archivos: `git diff -M --name-status d05ae6d HEAD` no tiene `R` ni `D`.

## Verificación por punto

### 1 · Hook `tooling/alias-hook.ts` (R5) — correcto
- **Solo intercepta `@/` desde módulos `file:`.** L40: `specifier.startsWith('@/') && context.parentURL?.startsWith('file:')`. El resto, incluidos `@hono/…`, `@scope/…`, `node:` y las rutas relativas, va tal cual a `nextResolve` (L47). El test R5 cubre `@scope/pkg`, `plain` y `node:path`. La API real arranca con el hook e importa `@hono/node-server`.
- **Resolución.** Siempre delega en `nextResolve` (L44), así que Node conserva sus validaciones. Un destino inexistente da `ERR_MODULE_NOT_FOUND` con la ruta resuelta dentro de `src/`.
- **Fuera de una app.** Con `package.json` sin `src/`, como la raíz para `tests/`, resuelve a `<raíz>/src/…`, que no existe, y falla con `ERR_MODULE_NOT_FOUND`. Sin ningún `package.json` por encima pasa tal cual y Node falla igual que sin hook. Cumple R5, y el test lo cubre (`outside/uses-alias.ts`).
- **Rendimiento.** `packageRootByDir` (L23-36) memoriza cada directorio visitado, también los intermedios de la recursión. Cada directorio cuesta un solo `existsSync`. Medí la carga de `apps/api/src/app.ts` 5 veces: 68–101 ms en `d4bc293` sin hook y 50–59 ms en `HEAD` con hook. La suite unitaria de la API tardó 2,6 s con 429 tests. No hay ninguna regresión.
- **Subir directorios en vez de `findPackageJSON`.** La decisión está justificada, y design §1 la permitía. Reproduje en Node v26.14.0 lo que dice el reporte: `findPackageJSON(<file URL>)` devuelve **la ruta del propio módulo** si no hay ningún `package.json` por encima, y lanza `ERR_MODULE_NOT_FOUND` si el archivo no existe.
- **Sin el hook falla.** En un worktree de `HEAD`, `node src/main.ts` sin hook da `ERR_MODULE_NOT_FOUND: Cannot find package '@/auth'`.

### 2 · Precarga del hook en todas las invocaciones de Node (R6, R7) — completa
- **Scripts.** La API lleva `--import=../../tooling/alias-hook.ts` en `start`, `webhook:demo`, `test`, `test:integration`, `db:migrate` y `auth:seed-admin`. La web lo lleva en el `node --test` de `test` y `test:integration`. La raíz no, porque sus `node --test` solo ejecutan `tests/`. No hay `NODE_OPTIONS` en ningún script.
- **Procesos hijos.** Busqué yo mismo `process.execPath`, `spawn`, `spawnSync`, `execFile`, `fork`, `exec`/`execSync`, `'node'` y `Worker(` en `apps/`, `tests/`, `tooling/`, `scripts/`, `init.sh`, `init.config.sh`, `docker-compose.yml` y `playwright.config.ts`. Hay exactamente 14 hijos de Node con `process.execPath` y los 14 pasan el hook: `main.boot.test.ts` ×2, `config.test.ts`, `main.auth.integration.test.ts` ×2, `main.operations.boot.integration.test.ts` ×2, `main.worker.integration.test.ts` ×2, `dashboard-boot.integration.test.ts`, `seed-admin.integration.test.ts`, `db/test-helpers.ts`, `apps/web/tests/helpers/servers.ts` y `tests/integration-scripts.test.ts`. La única excepción es `tests/alias-hook.test.ts`, que lanza Node con y sin hook a propósito.
  - Los demás `spawnSync` lanzan `bash`, `sh`, `git`, `docker`, `pnpm`, `tsc`, `oxfmt` y `drizzle-kit`, que no ejecutan código de las apps con Node.
  - `playwright.config.ts` no tiene `webServer`.
  - `startWeb` sirve `dist/` con `node:http` dentro del worker, sin lanzar ningún proceso.
  - `docker-compose.yml` solo levanta Postgres. No hay Dockerfile.
  - `scripts/feature-list-query` usa `node` para leer `feature_list.json`, no código de las apps.
- **Fuente única.** `apps/api/src/test-support/alias-hook-args.ts` sirve a la API y a los e2e, y `tests/workspace.ts` (`aliasHookPath`) a la raíz. El test R7 comprueba que apuntan al mismo archivo.
- **`pnpm --filter @tive/api start` arranca con el hook, sin credenciales reales.** Lo ejecuté en un worktree de `HEAD`, que no tiene `.env` (`../../.env not found. Continuing without it.`). Usé `env -i PATH HOME DATABASE_URL=postgres://fake:fake@127.0.0.1:1/fake PORT=18997 WORKER_ENABLED=false RECONCILIATION_ENABLED=false`.
  - Salida: «Sincronización con Tive deshabilitada: TIVE_CLIENT_ID es obligatoria…» y «API escuchando en el puerto 18997».
  - `/health` respondió `503`, porque la base es falsa, y `POST /webhooks/tive` respondió `503`, porque la ingesta está deshabilitada. Paré el proceso.
  - Con el mismo entorno, `auth:seed-admin` y `db:migrate` cargan todos sus módulos: fallan solo por `ADMIN_EMAIL` y por la conexión, no por `ERR_MODULE_NOT_FOUND`.
  - No leí el `.env` y no hubo ninguna llamada a Tive.

### 3 · Conversión (R8) y detectores (R10) — mecánica, completa y con las excepciones acotadas
- **Commit 2 (`a720b80`):** 196 archivos de las apps y el test nuevo `tests/import-style.test.ts`. Comparé por script las 683 parejas de líneas `-`/`+`.
  - Al sustituir el especificador por un marcador, son idénticas.
  - En cada pareja, el `@/…` resuelve al mismo archivo que el `../…` original.
  - No hay ninguna diferencia más.
- **Completa.** Con `rg`, los únicos `../` que quedan en código real de `apps/api/src`, `apps/web/src` y `apps/web/tests` son:
  - **Excepción 1:** las importaciones de los e2e a `../../api/src/…` y la de `servers.ts` a `../../../api/src/test-support/…`.
  - **Excepción 2, cierre web de la API:** `db/test-helpers.ts` → `../test-support/…`, `scrypt-password-hasher.ts` → `../domain/auth-ports.ts` y `postgres-reconciliation-lock.ts` → `../domain/reconciliation-ports.ts`.
  - Los demás son cadenas de muestra de los tests de arquitectura. Ningún `.svelte` conserva `../`.
- **El test de R8 falla con casos que deberían fallar.** En un worktree de `HEAD`, con cinco cambios a propósito, el test pasó de 4/4 a 1 fallo con exactamente estas 5 infracciones (más un duplicado):
  1. `login.use-case.ts` vuelto a `../domain/auth-types.ts`: «importación entre carpetas».
  2. `scrypt-password-hasher.ts` pasado a `@/auth/domain/auth-ports.ts`: «pertenece al cierre web».
  3. `Analytics.svelte` vuelto a `../lib/api.ts`: «importación entre carpetas».
  4. Un `apps/api/src/db/zz-mut.ts` con `../../drizzle.config.ts`: «cruza ../../».
  5. Un e2e nuevo que importa un `health/domain/zz-closure.ts` que usa `@/`. El cierre creció solo y lo marcó.

  Al restaurar, 4/4.
- **Los detectores detectan con los dos estilos.** En el mismo worktree añadí `@/health/infrastructure/…` a `check-health.use-case.ts`, `@/processing/infrastructure/…` a `classification.ts`, y `@/tive-api/infrastructure/…` y `@hono/node-server` a `tive-types.ts`. Los tres tests fallaron, con 3 fallos, y nombraron cada infracción. Con `../infrastructure/…` también fallaron los tres. Sin cambios pasan 17/17.
  - `auth-module.test.ts` y `alert-catalog-module.test.ts` reutilizan `importSpecifiers` y `forbiddenReason` de `architecture.test.ts`. La comprobación `includes('drizzle')` de alert-catalog no depende del estilo.

### 4 · Procedimientos de design §9 (R9, R15, R16) — repetidos y conformes
Los ejecuté en worktrees temporales bajo el scratchpad, con `pnpm install --frozen-lockfile --offline`. Después los borré con `git worktree remove`.
- **R9, `d4bc293` → `a720b80`.** `vite build` en los dos y `diff -r` de `apps/web/dist`: **vacío**.
  - En los dos salen `index-bMeDqYwy.js` e `index-uwu0rPzr.css`.
  - La huella (sha256 de la lista ordenada de sha256) es `b57d8b337b1c9285de82528cf78e35ab4cb2abb0968dddc80703d041bd9928f2` en los dos, la misma del reporte.
- **R15, `edd91b7` → `1a3f03f`.**
  - Sobre el padre, `pnpm fmt:check` terminó con exit 1.
  - `pnpm fmt` cambió 234 archivos.
  - `git diff --exit-code 1a3f03fd70dc5aa85d72a08b517ee8dc07a36a99` terminó con **0**: el árbol es exactamente el del commit 4.
  - Una segunda pasada: «All matched files use the correct format» (423 archivos).
- **R16, build equivalente.** Compilé `edd91b7` y `1a3f03f` con una configuración temporal sin versionar: `mergeConfig(vite.config.ts, { esbuild: { minifyIdentifiers: false }, build: { outDir: <scratch> } })`.
  - **CSS:** `index-uwu0rPzr.css` es idéntico con `cmp`. Las fuentes también lo son.
  - **`index.html`:** solo cambia el nombre del JS (`index-QlD3EtH2.js` → `index-CEUXwcdt.js`).
  - **JS normalizado:** colapsé los espacios y partí por `;`. Hay 4081 sentencias en los dos y una sola distinta, la 1179. Tiene exactamente 4 cambios, todos de delimitador `'` → `` ` `` en dos plantillas `from_html` de `Admin.svelte` (`sec-catalogo` y `recon-card`).
  - En el JS sin normalizar, la única diferencia es un salto de línea con sangría dentro del texto, donde antes había un espacio: «Si la prueba en⏎…vivo (#4)…» y «…recupera las que falten.⏎…Queda en la auditoría.». No se añade ni desaparece ningún nodo del DOM. Coincide con el reporte y con design §7.

### 5 · Oxfmt, alcance, lint y blame (R11–R14, R17) — correcto
- **`.oxfmtrc.json`:** `printWidth: 120`, `singleQuote: true`, `semi: true`, `trailingComma: "all"`, `sortPackageJson: false`, `svelte: true` y `htmlWhitespaceSensitivity: "strict"`, más los `ignorePatterns` de design §6. No hay ninguna otra opción, ni `sortImports` ni `sortTailwindcss`.
- **Versión fijada:** `oxfmt` es `"0.82.0"` en `devDependencies` de la raíz, sin `^` ni `~` (`oxfmt --version` → 0.82.0). El lockfile solo añade `oxfmt`, `tinypool` y los binarios `@oxfmt/binding-*` (229 inserciones, 0 borrados). `svelte` se enlazó como dependencia par, así que no hizo falta añadirlo a la raíz.
- **Alcance, comprobado a escala del repo.** Reproduje en el scratchpad las 927 rutas versionadas, más `secret/`, `graphify-out/`, `dist/`, `test-results/` y `node_modules/` falsos, cada archivo con contenido sin formatear. Usé la configuración y el `.gitignore` del repo.
  - `oxfmt --list-different` listó **423** archivos. Coinciden exactamente con lo esperado según R12: `.ts`, `.svelte`, `.css`, `.js`, `.json`, `.yaml`/`.yml` y `.html` de `apps/` (menos `drizzle/`), `tests/`, `tooling/` y la configuración de la raíz, incluido `.oxfmtrc.json`.
  - No faltó ni sobró ninguno. Quedan fuera el Markdown, `.claude/` (incluidos sus `.js`, `.json`, `.toml` y `.yaml`), `docs/` (incluidos sus `.html` y `.json`), `specs/`, `progress/`, `secret/`, `graphify-out/`, `apps/api/drizzle/`, `feature_list.json` y `skills-lock.json`.
  - Es la misma cifra de archivos que da `pnpm fmt:check` en el repo.
- **El commit 4 solo contiene formato:** 234 archivos `M` (228 de las apps, 5 de `tests/` y `tooling/alias-hook.ts`), sin Markdown, `package.json`, configuración ni `drizzle/`. R15 lo demuestra.
- **R14: `./init.sh` falla si hay código sin formatear.** `LINT_CMD="pnpm fmt:check"`. En un worktree de `HEAD` vacié `TEST_CMD` y `TYPECHECK_CMD` y añadí `apps/api/src/zz-unformatted.ts` sin formatear.
  - `./init.sh` terminó con **exit 1** en «→ Lint...» y nombró el archivo.
  - Sin ese archivo: exit 0 y «✅ Lint sin errores».
  - `--harness-only` no ejecuta el lint: exit 0, sin «Lint» en la salida.
- **R17:** `.git-blame-ignore-revs` lista `a720b80023dc021911a88efa4ce51152c9809c88` (commit 2) y `1a3f03fd70dc5aa85d72a08b517ee8dc07a36a99` (commit 4). Son SHA completos, cada uno con su comentario. `git cat-file -t` devuelve `commit` y los dos son ancestros de `HEAD`. Con `git blame --ignore-revs-file`, las líneas de importación de `login.use-case.ts` se atribuyen a su autor original (`e322f70`).

### 6 · Alcance — respetado
- No hay oxlint ni ninguna regla de lint, ni orden de importaciones, clases o claves.
- `.gitignore` no cambia.
- No se renombra ni se mueve ningún archivo.
- **Sin cambios de lógica.** Fuera de los tests, las configuraciones y el hook, el commit 1 solo toca dos helpers de test (`db/test-helpers.ts` y `servers.ts`) para añadir `aliasHookArgs`. El commit 2 solo cambia especificadores y el 4 solo formato.
- **Ningún PNG** en los commits de la feature (`git log --name-only d05ae6d..b743a2d | grep .png` → 0).

### 7 · Documentación — correcta
- **`docs/conventions.md`** tiene dos secciones nuevas:
  - «Importaciones y alias `@/`»: los casos, las dos excepciones, la extensión obligatoria, dónde se resuelve y el hook en scripts e hijos.
  - «Formato (Oxfmt)»: los scripts, el alcance, la versión, `git config blame.ignoreRevsFile` y la fusión sin squash ni rebase.
- **`docs/architecture.md`:** la línea de las importaciones menciona `@/`, `./` y el hook.
- **`AGENTS.md`:** la fila `tooling/` en el mapa.
- **`README.md`:** no hay ninguno en la raíz (solo `.claude/skills/README.md` y `docs/payloads/README.md`), así que no hay tabla «componentes» que sincronizar. La skill `docs-readme-sync` no aplica.

## Observaciones
No bloquean la aprobación:

1. **Fusión de la rama.** Hay que fusionarla con commit de fusión, sin squash ni rebase (R17). Si no, `.git-blame-ignore-revs` apuntará a commits que no están en `main` y `tests/format.test.ts::R17` fallará allí.
2. **`.gitignore` ignora `secrets/` y no `secret/`.** Está fuera de alcance según la spec y queda como aviso para el humano. Oxfmt excluye `secret/` por `ignorePatterns`. No leí ni añadí nada de `secret/`.
3. **Trazabilidad por commits.** `docs/verification.md` pide actualizar la trazabilidad en cada commit. Aquí las filas se añadieron en los commits 3, 5 y 6 para dejar puros los commits 2 y 4. El reporte lo explica. El commit 1 podría haber llevado sus filas, pero eso no afecta al estado final.
4. **Límite del test estático de R7.** Solo reconoce `spawn`/`spawnSync(process.execPath, …)`, que es lo que pide la spec. Hoy no hay `execFile`, `fork` ni `spawn('node', …)` sobre código de las apps. Si aparecen, el test no los detectará.
5. **Capturas.** La suite reescribió 36 PNG versionados. Los restauré con `git checkout -- apps/web/tests/screenshots` sin analizarlos uno a uno. R16 queda demostrado con el build (CSS idéntico y el DOM sin cambios), como prevé design §9.

## Output de ./init.sh
`./init.sh` completo sobre `09ac496` (el árbol de la feature más el commit del leader, que solo toca el arnés): **exit 1, 4 min 41 s**, por `EADDRINUSE` en dos `beforeAll` de Playwright. El resto de la cadena lo ejecuté aparte.

```
══════════════════════════════════════════
  INIT — Tive · Gestor de Incidencias (Harness SDD)
══════════════════════════════════════════
→ Verificando entorno...            ✅ node, pnpm, docker, graphify · ✅ .env encontrado · ✅ DATABASE_URL definida
→ Instalando dependencias...        ✅ Dependencias instaladas (0 s)   (pnpm install --frozen-lockfile)
→ Verificando coherencia del harness...
✅ Archivos del harness presentes · ✅ feature_list.json válido
⚠️  Feature en progreso: alias-and-format
✅ Feature '<cada una>' supera los gates (…'alias-and-format' supera los gates para in_progress)
✅ STATUS.md sincronizado con feature_list.json
→ Build...                          ⚠️  BUILD_CMD vacío en init.config.sh — se salta build
→ Ejecutando tests...
 Container gestor-de-incidencias--tive-postgres-1 Healthy
apps/api test:              ℹ tests 429 · pass 429 · fail 0   (duration_ms 2581)
apps/web test (node:test):  ℹ tests 94 · pass 94 · fail 0
apps/web test (Playwright):
  1) tests/ui-console.spec.ts:134:3 › ui-console: consola de operación › R1: cabecera de la maqueta …
     Error: listen EADDRINUSE: address already in use 127.0.0.1:57234     ← WEB_PORT del beforeAll
  2) tests/ui-redesign-a.spec.ts:295:5 › R1 R2 R5–R8 R10 R11 R13: matriz 360 dark
     Error: listen EADDRINUSE: address already in use 127.0.0.1:57306     ← firstPort del beforeAll
  2 failed · 26 did not run · 128 passed (4.6m)
ERR_PNPM_RECURSIVE_RUN_FIRST_FAIL
real 4m41.267s
EXIT=1
```

Los dos fallos son `listen EADDRINUSE` del `startWeb` en el `beforeAll`. Los puertos son fijos y caen dentro del rango efímero de Linux (32768–60999). Es la intermitencia conocida, anterior a #23, que el reporte también registró en la línea base y en el commit 1. Los 26 «did not run» son los demás tests de esos dos archivos, en modo serie.

**Cada spec repetido por separado:**

```
pnpm --filter @tive/web exec playwright test tests/ui-console.spec.ts     → 12 passed (9.0s)
pnpm --filter @tive/web exec playwright test tests/ui-redesign-a.spec.ts  → 16 passed (41.5s)
```

En total pasan los 156 e2e: 128 + 12 + 16.

**El resto de la cadena, ejecutado aparte en el mismo orden que `init.sh`:**

```
node --test 'tests/**/!(*.integration).test.ts'   ℹ tests 50 · pass 50 · fail 0        rc=0
pnpm test:integration                              apps/web 0 · apps/api 181/181 · raíz 4/4   rc=0
pnpm fmt:check (LINT_CMD)                          All matched files use the correct format.
                                                   Finished in 560ms on 423 files          rc=0
pnpm typecheck (TYPECHECK_CMD)                     apps/web: COMPLETED 395 FILES 0 ERRORS 0 WARNINGS; tsc API y raíz sin errores   rc=0
```

Al terminar restauré las capturas (`git checkout -- apps/web/tests/screenshots`). El árbol quedó limpio: solo `secret/` sin seguimiento, como al empezar.
