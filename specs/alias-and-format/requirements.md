---
feature: "alias-and-format"
status: approved     # draft | approved
tags: [harness, spec]
---

# Requisitos — [[alias-and-format]]

> Feature #23 · TIV-23 · prioridad P2. Herramientas de código: alias de importación `@/` y formateo con Oxfmt.
> Notación EARS. Cada requisito tiene un id único R<n>, inmutable una vez aprobado. Ver [[design]] para las decisiones técnicas y las mediciones, y [[../../docs/architecture|architecture]] para las reglas de capas.
> No cambia el comportamiento de la API ni de la web. Tampoco cambia el aspecto aprobado en [#20](../ui-redesign/design.md).

## Decisiones del humano (2026-12-09), vinculantes

1. **Alias `@/`** en `apps/web` (→ `apps/web/src`) y en `apps/api` (→ `apps/api/src`).
2. **Formateador Oxfmt**, paquete npm `oxfmt`. Documentación oficial: <https://oxc.rs/docs/guide/usage/formatter.html>. Conserva el estilo actual: comillas simples, punto y coma y 120 columnas.
3. **Scripts `fmt` y `fmt:check`.** `./init.sh` falla si hay código sin formatear, vía `LINT_CMD` de `init.config.sh`. El commit del formateo masivo va en `.git-blame-ignore-revs`. **Sin oxlint.**
4. **Orden:** se implementa después de cerrar #21 `console-triage-fixes` y antes de implementar #22 `design-system`.

## Precondiciones

- **#21 `console-triage-fixes` cerrada (`done`) y fusionada en `main`.** La rama `TIV-23-alias-and-format` sale de `main` después de esa fusión.
- **Ninguna otra rama con cambios de código pendientes de fusionar.** La conversión de importaciones y el formateo tocan unos 230 archivos, así que cualquier rama abierta en paralelo tendría conflictos en casi todos sus archivos.
- **#22 `design-system` no ha empezado a implementarse.** Su spec puede estar aprobada. Sus referencias de la fase 0 se toman sobre el código ya formateado.

## Correspondencia con los criterios de aceptación

| Criterio de aceptación (`feature_list.json`) | Requisitos |
|---|---|
| `@/` resuelve a `apps/web/src` y a `apps/api/src` en Vite, en TypeScript (typecheck y svelte-check) y en todas las ejecuciones de Node (arranque, tests, migraciones, seed y procesos hijos) | R1, R2, R3, R4, R5, R6, R7 |
| Las importaciones entre carpetas pasan a `@/`; ninguna importación relativa cruza más de un nivel (`../../`) | R8, R9, R10 (excepciones en R8 y pregunta 3) |
| Oxfmt formatea con el estilo actual (comillas simples, punto y coma, 120 columnas) y `pnpm fmt:check` pasa | R11, R12, R13, R15 |
| `./init.sh` falla si hay archivos sin formatear | R14 |
| El commit del formateo masivo es solo de formato y está en `.git-blame-ignore-revs` | R15, R16, R17 |
| Sin regresiones: unitarios, integración, e2e, typecheck y capturas idénticas | R9, R16, R18 |

## Términos

- **App:** cada paquete de `apps/*` con carpeta `src/`. Hoy son `apps/api` y `apps/web`.
- **Importación:** un especificador de módulo en `import … from`, `export … from`, `import '…'` o `import('…')`. No son importaciones las rutas que se calculan con `new URL(…, import.meta.url)`, `path.join` o `fileURLToPath`. Tampoco lo son las cadenas de ejemplo dentro de los tests de arquitectura.
- **Importación entre carpetas:** una importación relativa que empieza por `../` y apunta dentro del `src/` de la misma app.
- **Hook de alias:** el módulo de resolución para Node de [[design]] §1. Se carga con `--import` y hace que Node resuelva `@/`.
- **Cierre web de la API:** los archivos de `apps/api/src` que importa `apps/web/tests` directa o indirectamente. Hoy son siete. Se calcula siempre a partir de las importaciones, no con una lista fija.
- **Alcance del formateo:** los archivos que comprueba `pnpm fmt:check` según R12.

## Requisitos funcionales

### Alias `@/`

- **R1**: WHEN un archivo de `apps/api/src`, `apps/web/src` o `apps/web/tests` importa `@/<ruta>`, THE SYSTEM SHALL resolverlo a `apps/<app>/src/<ruta>` de su propia app en `pnpm typecheck`, que incluye `tsc` de la API, `svelte-check` y `tsc` de la web.
  - **Extensión obligatoria:** se escribe la extensión real (`@/lib/api.ts`, `@/components/Foo.svelte`), igual que en las importaciones relativas. Una importación `@/…` sin extensión o a un archivo inexistente es un error de typecheck.
  - **Configuración:** el `tsconfig.json` de cada app declara `paths` `@/*` → `./src/*`. No usa `baseUrl`.
  - **Verificación:** un test de tooling comprueba con `tsc --showConfig` que cada app tiene ese `paths`. Otro test crea en un directorio temporal un proyecto con una importación `@/` sin extensión y espera que `tsc --noEmit` falle. Además, `pnpm typecheck` termina en verde después de la conversión de R8.
- **R2**: WHEN Vite (`vite build` o `vite dev`) resuelve un especificador de `apps/web` que empieza por `@/`, THE SYSTEM SHALL resolverlo a `apps/web/src`.
  - **Paquetes con ámbito:** `@fontsource/…`, `@sveltejs/…`, `@tailwindcss/…` y cualquier otro `@<scope>/…` se resuelven como hoy.
  - **`vite.config.ts`:** no usa `@/`.
  - **Verificación:** un test `R2 (#23)` que resuelve con la configuración de `apps/web/vite.config.ts` `@/lib/<archivo>.ts` (a `apps/web/src/lib/`) y `@fontsource/ibm-plex-sans/400.css` (sin cambios). Por ejemplo, con `resolveId` de un servidor de Vite creado en el test. Además, `vite build` termina en verde con los componentes convertidos. La equivalencia del build se exige en R9.
- **R3**: WHEN Playwright carga los specs y los helpers de `apps/web/tests` que importan `@/…`, incluidas las importaciones de valores y no solo de tipos, THE SYSTEM SHALL resolverlos a `apps/web/src`.
  - **Mecanismo:** la resolución de `paths` que Playwright ya aplica con `apps/web/tsconfig.json`. No hace falta configuración adicional.
  - **Verificación:** un spec de humo nombrado `R3 (#23)` importa un valor de `@/lib/…` y comprueba su uso. Además, la suite e2e queda en verde.
- **R4**: WHEN `drizzle-kit generate` se ejecuta con `apps/api/drizzle.config.ts` después de la conversión, THE SYSTEM SHALL cargar el esquema sin errores e informar de que no hay cambios de esquema, sin generar ninguna migración.
  - **Verificación:** un test que ejecuta `drizzle-kit generate` con una copia temporal de la configuración, cuyo `out` apunta a una copia temporal de `apps/api/drizzle/`, y espera «No schema changes» y ningún archivo nuevo. No hace falta base de datos.
- **R5**: WHILE un proceso de Node tiene precargado el hook de alias, WHEN un módulo de una app importa `@/<ruta>` de forma estática, dinámica o como re-export, THE SYSTEM SHALL cargar `apps/<app>/src/<ruta>`, donde `<app>` es la app del módulo que importa.
  - **Cualquier otro especificador** (relativo, `node:`, paquetes con o sin ámbito) se resuelve exactamente como sin hook.
  - **Destino inexistente:** IF el archivo resuelto no existe, THEN el proceso falla con `ERR_MODULE_NOT_FOUND` y el mensaje nombra la ruta resuelta dentro de `src/`.
  - **Fuera de una app:** IF el módulo que importa no pertenece a un paquete con `src/` (por ejemplo, `tests/` de la raíz), THEN también falla con `ERR_MODULE_NOT_FOUND`.
  - **Sin hook:** una importación `@/` falla con `ERR_MODULE_NOT_FOUND`. El test lo documenta.
  - **Verificación:** tests de tooling `R5 (#23)` que lanzan Node con el hook sobre dos paquetes de prueba creados en un directorio temporal, cada uno con su `src/`. Cubren la importación estática, la dinámica y el re-export, cada paquete con su propio `src`, un paquete con ámbito sin cambios, un destino inexistente y la ejecución sin hook.
- **R6**: WHEN se ejecuta cualquier script de `package.json` que lanza Node sobre código de una app, THE SYSTEM SHALL precargar el hook de alias con `--import=<ruta del hook>`.
  - **API:** `start`, `webhook:demo`, `test`, `test:integration`, `db:migrate` y `auth:seed-admin`.
  - **Web:** el `node --test` de `test` y `test:integration`.
  - **Raíz:** sus `node --test` solo ejecutan `tests/`, que no pertenece a ninguna app y no puede usar `@/`. No precargan el hook (ver [[design]] §2, tabla de invocaciones).
  - **Sin `NODE_OPTIONS`:** el hook no se inyecta por `NODE_OPTIONS`.
  - **Test runner:** los subprocesos que crea `node --test` heredan el hook por `execArgv`. No hace falta nada más para ellos.
  - **Verificación:** el test de tooling de scripts comprueba que cada invocación de `node` en los scripts de `apps/*` incluye `--import=` con la ruta del hook. Se adaptan los patrones de los tests de #1 R10 y R13 (`/node --test/`) para admitir opciones antes de `--test`, sin cambiar lo que comprueban. Además, `pnpm test` y `pnpm test:integration` quedan en verde.
- **R7**: WHEN un test o un helper lanza un proceso hijo con `process.execPath` que ejecuta código de una app, THE SYSTEM SHALL pasarle el hook de alias de forma explícita en sus argumentos, sin depender de `NODE_OPTIONS` ni del entorno heredado.
  - **Motivo:** casi todos esos lanzamientos usan a propósito un entorno limpio (`{ PATH, … }`).
  - **Ámbito hoy:** los arranques de `src/main.ts` en `main.boot.test.ts`, `config.test.ts`, `main.auth.integration.test.ts`, `main.operations.boot.integration.test.ts`, `main.worker.integration.test.ts` y `dashboard-boot.integration.test.ts`; `seed-admin.ts` en `seed-admin.integration.test.ts`; `migrate.ts` en `runDbMigrate` de `db/test-helpers.ts`; la API de los e2e en `apps/web/tests/helpers/servers.ts`; y el `node --test` de la sonda de `tests/integration-scripts.test.ts`.
  - **Fuente única:** cada app obtiene los argumentos del hook de un único punto (ver [[design]] §2).
  - **Fallo por otro motivo:** los tests que esperan que el hijo falle comprueban también que su salida no contiene `ERR_MODULE_NOT_FOUND`, para no pasar por un motivo equivocado.
  - **Verificación:**
    - Un test `R7 (#23)` que lanza un hijo con los argumentos compartidos sobre un módulo que importa `@/` y espera que termine con código 0.
    - Un test estático que recorre `apps/` y `tests/` y falla si alguna llamada a `spawn` o `spawnSync` con `process.execPath` no usa esos argumentos.
    - Los tests de arranque en verde después de la conversión.

### Conversión de importaciones

- **R8**: WHEN termina la conversión, THE SYSTEM SHALL cumplir esta regla en `apps/api/src`, `apps/web/src` y `apps/web/tests`:
  - **Entre carpetas:** toda importación entre carpetas usa `@/` con extensión. Hoy son unos 680 especificadores en unos 195 archivos: 614 en 178 archivos de la API, unos 66 en 16 componentes `.svelte` y 3 en dos specs de Playwright (ver [[design]] §5).
  - **Mismo directorio:** las importaciones que empiezan por `./` se quedan relativas.
  - **Excepción 1 — importaciones entre apps:** las de `apps/web/tests` a `apps/api/src` (hoy 41, `../../api/src/…`) se quedan relativas. `@/` resuelve siempre a la app propia (pregunta 3).
  - **Excepción 2 — cierre web de la API:** sus archivos conservan importaciones relativas. Se comprueban también con la configuración de TypeScript de la web, donde `@/` apunta a `apps/web/src`. Hoy afecta a `auth/infrastructure/scrypt-password-hasher.ts` y `reconciliation/infrastructure/postgres-reconciliation-lock.ts`.
  - **Fuera de esas excepciones,** ninguna importación relativa empieza por `../../`.
  - **Verificación:** un test de tooling `R8 (#23)` que recorre esas carpetas, calcula el cierre web de la API a partir de las importaciones y lista las infracciones. La lista debe quedar vacía. El test falla también si un archivo del cierre usa `@/`, con un mensaje que explica la excepción.
- **R9**: WHEN se aplica el commit de conversión de importaciones, THE SYSTEM SHALL comportarse igual que en su commit padre.
  - **Build web:** `vite build` produce un `dist/` idéntico byte a byte al del commit padre.
  - **Suites:** unitarios, integración, e2e y `pnpm typecheck` en verde.
  - **Contenido del commit:** solo cambian especificadores de importación (más los ajustes de R10 si van en el mismo commit). No cambia ninguna otra línea.
  - **Verificación:** el procedimiento de comparación de `dist/` de [[design]] §9 lo ejecutan el implementer y el reviewer y lo registran en `progress/impl_alias-and-format.md`. Además, la ejecución de `./init.sh`.
- **R10**: WHEN los tests que protegen la regla de dependencia analizan especificadores de importación, THE SYSTEM SHALL tratar `@/` como una ruta interna de la app y seguir detectando las mismas infracciones con los dos estilos.
  - **Tests afectados:** `architecture.test.ts` (#1 R8), `processing-module.test.ts`, `auth-module.test.ts`, `alert-catalog-module.test.ts` y `tive-api-module.test.ts`.
  - **Se detecta:** `@/<módulo>/infrastructure/…` desde `domain/` o `application/`.
  - **Se permite:** `@/<módulo>/domain/…`.
  - **`@/` no es una dependencia externa:** hoy `tive-api-module.test.ts` trata así todo especificador que no empieza por `.` ni por `node:`.
  - **`@/` no se confunde con `@hono/…`.**
  - **Verificación:** casos de muestra nombrados `R10 (#23)` con los dos estilos en cada detector, más el test real sobre el código convertido.

### Formateo con Oxfmt

- **R11**: THE SYSTEM SHALL tener en la raíz un `.oxfmtrc.json` con estas opciones:
  - `printWidth: 120`, `singleQuote: true`, `semi: true` y `trailingComma: "all"`;
  - `sortPackageJson: false`;
  - `svelte` activado y `htmlWhitespaceSensitivity: "strict"` (pregunta 1);
  - los `ignorePatterns` de R12.

  Condiciones adicionales:
  - **Por defecto:** el resto de opciones se queda en el valor por defecto de Oxfmt, sin ordenar importaciones ni clases de Tailwind.
  - **Versión:** `oxfmt` es `devDependency` de la raíz con la versión exacta fijada, sin `^` ni `~`.
  - **Verificación:** un test de tooling `R11 (#23)` lee la configuración y comprueba esas opciones, la lista de exclusiones y el formato exacto de la versión.
- **R12**: WHEN se ejecuta `pnpm fmt` o `pnpm fmt:check`, THE SYSTEM SHALL procesar solo el alcance del formateo y no leer ni modificar nada fuera de él.
  - **Dentro:** los `.ts`, `.svelte`, `.css`, `.js`, `.json`, `.yaml`/`.yml` y `.html` de `apps/` (menos `apps/api/drizzle/`), `tests/`, la carpeta del hook y los archivos de configuración de la raíz (`package.json`, `tsconfig*.json`, `.oxfmtrc.json`, `pnpm-workspace.yaml` y `docker-compose.yml`).
  - **Fuera:** todo el Markdown (`**/*.md`, pregunta 2), `docs/`, `specs/`, `progress/`, `.claude/`, `secret/`, `graphify-out/`, `feature_list.json`, `skills-lock.json` y `apps/api/drizzle/`, que es generado. También lo que ignoran `.gitignore` y Oxfmt por defecto: `node_modules`, `pnpm-lock.yaml`, `dist/` y `test-results/`.
  - **Verificación:** un test de tooling `R12 (#23)` que reproduce la estructura en un directorio temporal, con la configuración del repo y un archivo mal formateado en cada carpeta incluida y excluida. Ejecuta `oxfmt --list-different` y espera exactamente los incluidos.
- **R13**: WHEN se ejecuta `pnpm fmt` en la raíz, THE SYSTEM SHALL formatear en su sitio todo el alcance. WHEN se ejecuta `pnpm fmt:check`, THE SYSTEM SHALL no modificar ningún archivo y terminar con código ≠ 0 nombrando los archivos sin formatear, o con 0 si no hay ninguno.
  - **Verificación:** un test de tooling `R13 (#23)` con un archivo mal formateado en un directorio temporal: `fmt:check` falla, nombra el archivo y lo deja intacto; tras `fmt`, `fmt:check` pasa. Además comprueba que los scripts de la raíz son exactamente `oxfmt` y `oxfmt --check`.
- **R14**: IF algún archivo del alcance no está formateado, THEN `./init.sh` (sin argumentos) SHALL terminar con código ≠ 0 en su paso de lint.
  - **Configuración:** `init.config.sh` define `LINT_CMD="pnpm fmt:check"`.
  - **`--harness-only`:** no ejecuta el formateador.
  - **Verificación:** `tests/init-config.test.ts` comprueba `LINT_CMD`, con un test nombrado `R14 (#23)`. Que un `LINT_CMD` que falla corte `./init.sh` ya lo garantiza `set -e`.
- **R15**: WHEN se aplica el formateo masivo, THE SYSTEM SHALL registrarlo en un único commit cuyo árbol sea exactamente el resultado de ejecutar `pnpm fmt` sobre el árbol de su commit padre.
  - **Contenido:** sin ninguna otra modificación, ni de código ni de configuración ni de archivos fuera del alcance.
  - **Después del commit:** `pnpm fmt:check` pasa en todo el repo.
  - **Preparación:** el commit se prepara añadiendo solo los archivos que modificó el formateador, nunca con `git add -A` (ver el riesgo de `secret/` en [[design]]).
  - **Verificación:** el procedimiento de [[design]] §9: sobre el commit padre, `pnpm fmt` y `git diff --exit-code <commit de formateo>`. Lo ejecutan el implementer y el reviewer y lo registran en `progress/impl_alias-and-format.md`.
- **R16**: WHEN se aplica el formateo masivo, THE SYSTEM SHALL no cambiar el comportamiento ni el aspecto de la API ni de la web.
  - **CSS:** el CSS que genera `vite build` es idéntico byte a byte al del commit padre.
  - **JS:** el JS es idéntico salvo espacios en blanco dentro de texto o de cadenas de plantilla. Se compara con el procedimiento de [[design]] §9. Ningún nodo del DOM se añade ni desaparece.
  - **Suites:** unitarios, integración, e2e y `pnpm typecheck` en verde.
  - **Capturas:** IF la suite e2e regenera capturas versionadas distintas, THEN se listan en `progress/impl_alias-and-format.md` con su causa, y el humano las revisa antes del cierre.
  - **Verificación:** el procedimiento de [[design]] §9, registrado por el implementer y repetido por el reviewer. Además, la ejecución de `./init.sh`.
- **R17**: THE SYSTEM SHALL tener en la raíz un `.git-blame-ignore-revs` que lista el SHA completo (40 caracteres hexadecimales) del commit de R15, con un comentario que lo describe.
  - **Commit de conversión:** se incluye también el de R9 si el humano lo aprueba (pregunta 4).
  - **Validez de cada SHA:** corresponde a un commit alcanzable desde `HEAD`.
  - **Fusión:** la rama se fusiona sin squash ni rebase, con commit de fusión como el resto del repo, para que los SHA sigan existiendo en `main`.
  - **Verificación:** un test de tooling `R17 (#23)` que lee el archivo, comprueba el formato de cada línea no comentada y, con `git cat-file -t` y `git merge-base --is-ancestor`, que cada SHA es un commit alcanzable desde `HEAD`.

### Regresión

- **R18**: WHEN se entrega la feature, THE SYSTEM SHALL pasar `./init.sh` completo: instalación con el lockfile congelado, unitarios, integración, e2e, lint (`pnpm fmt:check`) y typecheck.
  - **Verificación:** la ejecución de `./init.sh` del implementer y la del reviewer, más los registros de R9, R15 y R16 en `progress/impl_alias-and-format.md`.

## Fuera de alcance

- **Linters.** Ni oxlint ni ningún otro, ni reglas de lint de ningún tipo.
- **Cambiar el estilo.** No se ordenan importaciones (`sortImports`), clases de Tailwind ni claves de `package.json`. No cambia la indentación de `<script>` y `<style>` en `.svelte`, ni se adoptan otras comillas o anchos.
- **Tocar lógica.** No cambia ningún comportamiento de la API ni de la web, ni contratos, textos, estilos o datos. Tampoco se renombran ni se mueven archivos o carpetas de las apps.
- **Markdown y archivos del arnés.** No se formatean `docs/`, `specs/`, `progress/`, `.claude/`, los `.md` de la raíz ni `feature_list.json` (pregunta 2).
- **Archivos generados.** No se formatea `apps/api/drizzle/` ni se regeneran migraciones.
- **Endurecer la arquitectura.** No se añaden reglas nuevas, por ejemplo prohibir que `domain/` importe `db/`. Solo se mantiene la detección actual con los dos estilos (R10).
- **Otros alias.** No se crean un alias para la API desde la web (`@api/`) ni un paquete del workspace para sus helpers de test (pregunta 3).
- **Migrar a `#/`.** Tampoco se cambia la versión de TypeScript de `apps/web` (5.8.3) ni otras dependencias. Solo se añade `oxfmt` y, si hiciera falta, `svelte` en la raíz (ver riesgos en [[design]]).
- **Editor, hooks de git y CI.** No se configuran el LSP de Oxfmt, `.vscode/`, hooks de pre-commit ni CI.
- **`init.sh`.** No cambia su orden de pasos: el lint se ejecuta después de los tests, como hoy.
- **`.gitignore`.** No se corrige que ignore `secrets/` y no `secret/`. Se avisa en [[design]].

## Preguntas para el humano

1. **Espacios en blanco del marcado `.svelte` (R11, R16).** Con `htmlWhitespaceSensitivity: "css"` (el valor por defecto de Prettier), el formateador añade nodos de texto de espacio entre elementos. Por ejemplo, separa `<span class="cell-label">…</span><div class="cell-value">` en dos líneas y el DOM gana un nodo. Medido en una copia: 68 sentencias distintas en el JS generado, en `AuditLogView`, `Admin` y otros. Con `"strict"`, el DOM conserva su estructura: el CSS generado es idéntico y el JS solo difiere en espacios dentro de textos. A cambio, el marcado largo queda con cierres pegados del estilo `><span …` y `</div\n>`. *Recomendación:* `"strict"`, porque permite demostrar R16 sin capturas, que hoy no se comparan. La legibilidad del marcado se puede revisar en #22, que ya tendrá red de regresión visual.
2. **Alcance del formateo (R12).** Formatear el Markdown cambiaría 171 archivos (+2847/−2397): realinea todas las tablas, toca los frontmatter que leen los scripts del arnés y añade a cada edición de agentes y humanos la obligación de formatear. `feature_list.json` cambiaría (+19/−68) y se edita a mano en cada cambio de estado. *Recomendación:* excluir todo el Markdown, `docs/`, `specs/`, `progress/`, `.claude/`, `feature_list.json` y `skills-lock.json`, y formatear solo código y configuración.
3. **Excepciones a «ninguna importación relativa cruza `../../`» (R8).** `@/` apunta siempre a la app propia. Por eso las 41 importaciones de `apps/web/tests` a `apps/api/src` (`../../api/src/db/test-helpers.ts` y dos más) no pueden usar `@/`. Además, los archivos de la API que alcanzan esas importaciones se comprueban también con el `tsconfig` de la web. Si usaran `@/`, se resolverían a `apps/web/src` y romperían `pnpm typecheck`. *Recomendación:* aceptar las dos excepciones tal como las define R8, con el test que las hace explícitas. Un alias propio para la API o un paquete de helpers compartidos sería otra feature.
4. **¿Se ignora en `git blame` también el commit de conversión (R17)?** Son unos 680 cambios mecánicos de especificadores. Si no se ignora, `git blame` atribuye a #23 casi todas las líneas de importación. *Recomendación:* sí, incluirlo junto al del formateo.
5. **Ubicación del hook (R5).** La propuesta es una carpeta nueva `tooling/` en la raíz (`tooling/alias-hook.ts`), compartida por las dos apps, con su test en `tests/`. `scripts/` ya existe, pero contiene los scripts bash del arnés que comprueba `init.sh`. *Recomendación:* `tooling/`. Hay que añadirla al mapa de `AGENTS.md` y al `include` del `tsconfig.json` de la raíz.

**Respuesta del humano (2026-12-09):** se aceptan las cinco recomendaciones tal como están redactadas. #21 quedó fusionada en `main` (merge `9b2ad7b`) y la rama `TIV-23-alias-and-format` sale de ahí.

## Aprobación

- [x] Aprobado por humano (fecha: 2026-12-09)
