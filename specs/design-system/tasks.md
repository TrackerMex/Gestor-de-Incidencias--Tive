---
feature: "design-system"
status: draft        # draft | approved
tags: [harness, spec]
---

# Tareas — [[design-system]]

> Disciplina TDD. Cada tarea corresponde a un requisito de [[requirements]] y
> tiene siempre los mismos 3 sub-items, en este orden. Los tests nombran el R-id
> con el número de la feature (`R1 (#22): …`). Ver [[design]] para las técnicas.
> Se entrega en varios PR, uno por bloque. Cada PR cumple R23: huellas, tokens y PNG idénticos a las referencias de la fase 0, línea base del control sin entradas nuevas y `./init.sh` completo en verde.
> **Precondiciones:** #21 y #23 `alias-and-format` en `done` (orden del humano: #21 → #23 → #22). Ninguna referencia ni línea base se genera antes, y todas se toman sobre el código ya formateado con Oxfmt.
> Todo archivo nuevo o modificado importa `apps/web/src` con `@/` y pasa `pnpm fmt:check` (R24).
> En las fases 1–5 el «rojo» de cada requisito es doble. Primero falla el test o la categoría del control que lo describe. Después, la implementación no puede hacer fallar la red de la fase 0.

## Fase 0 · PR F0a — control de diseño, `ui-theme` e higiene de pruebas

### R9 — control de diseño con línea base y trinquete

- [ ] (1) Escribir `scripts/design-lint.test.ts` (`R9 (#22)`) con fragmentos `.svelte`, `.css` y `.ts` por categoría de [[design]] §1.10.
  - Casos que deben contar.
  - Falsos positivos que no: `white-space`, `currentColor`, `transparent`, `href="#…"`, selectores `#id`, comentarios y cadenas de tests.
  - Casos de trinquete: entrada nueva → falla; entrada que desaparece → falla y pide regenerar.
  - Rojo: el script no existe.
- [ ] (2) Implementación mínima:
  - `scripts/design-lint.ts`: tokenizador, categorías, salida `archivo:línea`, selector normalizado y `--write-baseline` seguido de `oxfmt`;
  - `scripts/design-lint.repo.test.ts`, que lo ejecuta sobre `apps/web/src`;
  - generar `design-lint.baseline.json` **después de #21 y #23**, sobre el código formateado. Todas las categorías con apariciones empiezan con trinquete;
  - añadir `scripts/**/*.test.ts` a la invocación de `node --test` con hook de `apps/web/package.json` e incluir `scripts/` en `tsconfig.json`.
- [ ] (3) Refactor con los tests en verde. Comparar las cuentas con las del inventario §1 y anotar en `progress/impl_design-system.md` las discrepancias con su causa, por ejemplo los cambios de #21. El formateo de #23 no cambia las cuentas, porque la identidad de una entrada no depende de la línea ni de los espacios.

### R8 — `ui-theme.spec.ts` sin CSSOM

- [ ] (1) Escribir `scripts/tests-hygiene.test.ts` (`R8 (#22)`), que busca `styleSheets`, `cssRules` y `cssText` en `apps/web/tests/` y espera 0. Rojo: `ui-theme.spec.ts` ~L62–75.
- [ ] (2) Reescribir el test de tokens de `ui-theme.spec.ts` con `getComputedStyle` sobre elementos, con las expectativas de [[design]] §1.9: chip sin `.pill`, `.sev`, `[data-testid="kpi-valor"]`, `.panel` y `body`.
- [ ] (3) Refactor con los tests en verde. Comprobar que el test pasa sin cambios con una copia local de `app.css` que meta `.chip`, `.sev` y `.kpi-valor` en `@layer` (prueba manual, sin commit) y anotarlo.

### R7 — ninguna ejecución normal escribe referencias (parte estática)

- [ ] (1) Ampliar `scripts/tests-hygiene.test.ts` (`R7 (#22)`): ninguna llamada a `page.screenshot` con `path` en `apps/web/tests/`. Rojo: hay 18 llamadas en 5 specs.
- [ ] (2) Pasar esas llamadas a `toHaveScreenshot`, si R6 demuestra que son deterministas, o a `testInfo.attach`. Fijar `updateSnapshots: 'none'` y `snapshotPathTemplate` en `playwright.config.ts`. La comparación de la matriz es de F0b; aquí solo deja de escribirse.
- [ ] (3) Refactor con los tests en verde.

## Fase 0 · PR F0b — matriz, huellas, PNG y manifiesto

### R1 — matriz de 136 estados desde pruebas versionadas

- [ ] (1) Escribir el test `R1 (#22)` que compara la lista de `helpers/visual/states.ts` con los archivos de `tests/screenshots/ui-redesign/` y `tests/visual/huellas/`. Rojo: no hay lista, ni huellas, ni prueba de la parte B.
- [ ] (2) Implementación mínima:
  - extraer la fixture a `tests/helpers/visual/fixture.ts`;
  - escribir `ui-redesign-b.spec.ts` con los 50 estados de [[design]] §1.2, con las mismas comprobaciones de desbordamiento y axe;
  - convertir `verify()` de `ui-redesign-a.spec.ts` a comparación.
- [ ] (3) Refactor con los tests en verde. Listar en `progress/impl_design-system.md` cada PNG que difiera del de #20, con su causa, para la revisión humana.

### R2 — huella estática

- [ ] (1) Escribir `design-system-selftest.spec.ts` (`R2 (#22)`).
  - Sobre un estado, inyectar `padding` +1 px en un nodo: se espera un fallo que nombre la clave y la propiedad.
  - Cambiar solo una clase: se espera que pase.
  - Rojo: el helper no existe.
- [ ] (2) Implementación mínima en `helpers/visual/fingerprint.ts` (recorrido, clave, propiedades, pseudoelementos, cajas, formato internado y comparación) y su llamada en `ui-redesign-a` y `ui-redesign-b`.
- [ ] (3) Refactor con los tests en verde. Medir el tamaño total de las huellas y aplicar la mitigación RS13 si pasa de 10 MB.

### R3 — huella de interacción

- [ ] (1) Escribir la autoprueba `R3 (#22)`: inyectar una regla `:hover` en un control del catálogo y esperar un fallo solo en «puntero encima». Rojo: el catálogo no existe.
- [ ] (2) Implementación mínima de `helpers/visual/interaction-catalog.ts` y `design-system-interaction.spec.ts`: 390 y 1440 px, ambos temas, sin movimiento reducido, con la técnica de [[design]] §1.4.
- [ ] (3) Refactor con los tests en verde. Revisar que el catálogo cubre cada fila de la tabla de migración de Button y cada interruptor.

### R4 — instantánea congelada de tokens

- [ ] (1) Escribir la autoprueba `R4 (#22)`: redefinir `--muted` por script y esperar un fallo. Rojo: no hay instantánea.
- [ ] (2) Implementación mínima de `design-system-tokens.spec.ts` y `tests/visual/tokens.fase0.json`: 2 temas × 6 anchos × 2 preferencias de movimiento, con los tokens de `app.css` fuera de `@theme`.
- [ ] (3) Refactor con los tests en verde. Dejar en el test la lista de tokens retirados aprobados, vacía hasta que se responda la pregunta 6.

### R5 — PNG píxel a píxel y entorno

- [ ] (1) Escribir la autoprueba `R5 (#22)`: inyectar un color distinto en una zona visible y esperar un fallo con el adjunto de la diferencia. Rojo: la matriz todavía escribe en lugar de comparar.
- [ ] (2) Implementación mínima:
  - `toHaveScreenshot` con `maxDiffPixels: 0` y `threshold: 0` en los 136 estados y en las capturas de la raíz deterministas;
  - `helpers/visual/environment.ts`;
  - omitir con anotación si el entorno es distinto.
- [ ] (3) Refactor con los tests en verde. Comprobar a mano el aviso simulando otro entorno (variable de prueba) y anotarlo.

### R6 — doble pasada, exclusiones y manifiesto

- [ ] (1) Escribir el test `R6 (#22)` de coherencia del manifiesto: los estados coinciden con los archivos, las exclusiones tienen causa y el commit y el hash del árbol tienen formato válido. Rojo: no hay manifiesto.
- [ ] (2) Implementación mínima de `scripts/visual-update.ts`: comprobar #21 y #23 en `done`, construir, hacer la primera pasada escribiendo, hacer la segunda comparando y escribir el manifiesto. Añadir `visual:update` a `package.json`, con el hook de #23.
- [ ] (3) Refactor con los tests en verde. Ejecutar `visual:update` en el entorno de referencia y corregir las fuentes de no determinismo antes de recurrir a exclusiones. Registrar las exclusiones en `progress/impl_design-system.md`.

### R7 — guardia de hashes (parte dinámica)

- [ ] (1) Escribir una autoprueba `R7 (#22)` que modifique un archivo de `tests/visual/` durante la ejecución y compruebe que el cierre global falla. Rojo: no hay `globalSetup` ni `globalTeardown`.
- [ ] (2) Implementación mínima de la guardia en `helpers/visual/reference-guard.ts`, conectada en `playwright.config.ts`. En modo actualización no actúa.
- [ ] (3) Refactor con los tests en verde. **Antes** de generar las referencias ([[design]] §1.8):
  - añadir `@source not "../tests/visual"` y `@source not "../scripts"` a `app.css`;
  - añadir `apps/web/tests/visual/**` a los patrones ignorados de `.oxfmtrc.json`.

## Fase 1 · PR F1 — tokens en capas

### R10 — primitivos, semánticos y alias

- [ ] (1) Pasar a cerradas en la línea base `C-PRIM-DUP`, `C-THEME-ALIAS` y `C-ALIAS-READ`, y la parte de `app.css` de `C-COLOR`. Ampliar `design-lint.test.ts` con sus casos (`R10 (#22)`). Rojo: `app.css` tiene colores literales en los semánticos.
- [ ] (2) Reescribir `app.css` en capas ([[design]] §2.1–§2.2): primitivos `--p-*`, semánticos con `var()` a primitivos y `@theme inline` con alias.
- [ ] (3) Refactor con la red de la fase 0 en verde: R2, R3, R4 y R5 idénticas. Si un reinicio `initial` cambia la huella, quitarlo y anotarlo.

### R11 — tokens nuevos con valores vigentes

- [ ] (1) Escribir `R11 (#22)` en `design-system-tokens.spec.ts`: valores esperados de [[design]] §2.1 en ambos temas. Rojo: los tokens no existen.
- [ ] (2) Definir `--family-*`, `--type-*-size` y `-leading` (y `--type-*` compuesto), `--z-*`, `--backdrop-*` y `--chart-series`.
- [ ] (3) Refactor con la red de la fase 0 en verde.

### R12 — sin colores literales ni repliegues; reglas muertas

- [ ] (1) Pasar a cerradas `C-COLOR` (todo `src`) y `C-FALLBACK` (`R12 (#22)`). Rojo: hay 19 repliegues y 3 colores vivos.
- [ ] (2) Quitar los repliegues de CSS y TS, conectar la serie de Lecturas y los `::backdrop` a sus tokens y borrar las tres reglas sin efecto ([[design]] §2.4).
- [ ] (3) Refactor con la red de la fase 0 en verde. Restaurar y anotar cualquier regla cuyo borrado cambie la huella. Aplicar RS7 si `::backdrop` sale transparente.

### R13 — puente verificable y `var()` resueltos

- [ ] (1) Escribir `scripts/tailwind-bridge.test.ts` (`R13 (#22)`) con tres comprobaciones: definiciones en `dist/`, candidatos fijos con sus declaraciones esperadas y clases de plantillas que solo generan `sr-only`. Pasar a cerrada `C-VAR-UNDEF`. Rojo: no hay alias.
- [ ] (2) Ajustar `@theme inline`, con los breakpoints canónicos, `--spacing` y las familias y tamaños, hasta que el test pase. Si `compile()` no es usable, usar la sonda de [[design]] §2.3.
- [ ] (3) Refactor con la red de la fase 0 en verde.

## Fase 2 · PR F2a, F2b y F2c — adopción de tokens

### R14 — literales equivalentes → tokens

- [ ] (1) Por cada PR, pasar a cerradas en los archivos del PR `C-SPACE`, `C-RADIUS`, `C-TYPE`, `C-FAMILY`, `C-TOUCH` y `C-Z`, con su caso en `design-lint.test.ts` (`R14 (#22)`). Rojo: las cuentas de esos archivos son mayores que 0. La categoría se cierra en toda la línea base en F2c.
- [ ] (2) Sustituir archivo a archivo, en el orden de [[design]] §3: F2a Console y Detail; F2b GuardMobile, ContextPanel, GuidedCloseDialog y KpiStrip; F2c el resto y las reglas de `app.css`. Pasar la red de la fase 0 tras cada archivo.
- [ ] (3) Refactor con la red en verde. Revertir cualquier sustitución con token dependiente del contexto que cambie la huella y anotarla como `T-CONTEXT` o `T-DURATION`.

### R15 — fuera de escala conservados y listados

- [ ] (1) Escribir `R15 (#22)` en `design-lint.repo.test.ts`: cada entrada con trinquete tiene `pasoCercano`. Rojo: la línea base de F0 no lo informa.
- [ ] (2) Calcular `pasoCercano` en el control y regenerar la línea base. Solo bajan entradas; no se añade ninguna.
- [ ] (3) Refactor con los tests en verde.

### R16 — letra e interlínea en `rem` (si se aprueba la pregunta 4)

- [ ] (1) Pasar a cerrada `C-TYPE-PX` en los archivos del PR (`R16 (#22)`). Rojo: hay `font-size` en px.
- [ ] (2) Convertir con `px / 16` exacto los valores sin token.
- [ ] (3) Refactor con la red de la fase 0 en verde.

## Fase 3 · PR F3a, F3b y F3c — componentes base

### R17 — Button (F3a)

- [ ] (1) Escribir `R17 (#22)` en `scripts/tests-hygiene.test.ts`: ninguno de los selectores de la tabla de migración de [[design]] §4.2 aparece en `apps/web/src`. Rojo: todos existen.
- [ ] (2) Crear `components/ui/Button.svelte` con variantes y preajustes. Migrar fila a fila. Colocar desde el padre con `class` y `:global` bajo un ancestro con alcance. Dividir las reglas de contenedor.
- [ ] (3) Refactor con la red de la fase 0 en verde (incluida la huella de interacción), los e2e por rol y nombre en verde y `svelte-check` sin errores ni avisos de CSS no usado.

### R18 — SeverityBadge (F3b)

- [ ] (1) Escribir el e2e `R18 (#22)`, que comprueba `data-severity` en minúsculas y el texto visible en Consola, Detalle, Administración · Catálogo, Analítica y Guardia. Pasar a cerrada `C-SEV-UPPER`. Rojo: Consola, Detalle, Administración y Analítica no emiten `data-severity`.
- [ ] (2) Crear `components/ui/SeverityBadge.svelte` ([[design]] §4.3), sustituir los cinco usos y sacar `.sev*` de `app.css` y `.severity*` de `GuardMobile.svelte`. Actualizar el localizador de `ui-theme.spec.ts` sin cambiar su expectativa.
- [ ] (3) Refactor con la red de la fase 0 en verde.

### R19 — Dialog (F3c)

- [ ] (1) Escribir `R19 (#22)` en `scripts/tests-hygiene.test.ts`: solo `components/ui/Dialog.svelte` llama a `showModal()`. Rojo: lo llaman `App.svelte` y `GuidedCloseDialog.svelte`.
- [ ] (2) Crear `components/ui/Dialog.svelte` con `{@attach}` y los preajustes `session` y `guided`. Migrar ambos diálogos y reescribir los selectores con ancestro `dialog` ([[design]] §4.4).
- [ ] (3) Refactor con la red de la fase 0 en verde, incluido `::backdrop` en `cierre-guiado-*` y `login-dialogo-expirado-*`, y con los e2e de foco y Escape en verde.

### R20 — sin selectores por `aria-label` (F3c)

- [ ] (1) Pasar a cerrada `C-ARIA-SEL` (`R20 (#22)`). Rojo: hay 15 selectores en 5 archivos.
- [ ] (2) Añadir las clases de [[design]] §4.5 al marcado y sustituir los selectores.
- [ ] (3) Refactor con la red de la fase 0 en verde.

## Fase 5 · PR F5 — reglas y control automático

### R21 — `docs/design-system.md` sincronizado

- [ ] (1) Escribir `scripts/design-docs-sync.test.ts` (`R21 (#22)`): la tabla del catálogo coincide con los tokens de `app.css` y cada categoría del control está documentada. Rojo: el documento no existe.
- [ ] (2) Escribir `docs/design-system.md` con el índice de [[design]] §5 y enlazarlo desde `docs/conventions.md`.
- [ ] (3) Refactor con los tests en verde.

### R22 — estado final del control

- [ ] (1) Escribir `R22 (#22)` en `design-lint.repo.test.ts`: cada categoría tiene el tipo esperado de [[design]] §1.10 y las cerradas tienen 0 entradas. Rojo: si quedó alguna sin cerrar.
- [ ] (2) Cerrar las categorías que falten.
- [ ] (3) Refactor con los tests en verde.

## Transversal — en cada PR de #22, desde F0a

### R24 — importaciones `@/` y `fmt:check`

- [ ] (1) En F0a, ampliar `scripts/tests-hygiene.test.ts` (`R24 (#22)`) para que revise las importaciones de los archivos de #22:
  - `components/ui/`, `tests/helpers/visual/`, las specs nuevas y `scripts/`;
  - ninguna llega a `apps/web/src` con ruta relativa y ninguna cruza más de un nivel.

  Rojo: un fragmento de prueba con `../src/…` falla.
- [ ] (2) Escribir todo archivo nuevo o modificado con `@/` y pasar `pnpm fmt:check` antes de cada commit.
- [ ] (3) `./init.sh` completo, con `fmt:check`, en verde en cada PR.

## Transversal — en cada PR de las fases 1, 2, 3 y 5

### R23 — cero cambio visual por fase

- [ ] (1) Antes de tocar código, ejecutar la red de la fase 0 (R2–R5 y R9) y `./init.sh` completo y anotar que están en verde. Rojo: cualquier diferencia que introduzca el cambio.
- [ ] (2) Implementar el PR sin tocar `apps/web/tests/visual/`, `apps/web/tests/screenshots/` ni las expectativas de los tests que fijan valores (`ui-console.spec.ts` ~L98, `ops-readonly.spec.ts` ~L87, `ui-login.spec.ts` ~L56, `ui-redesign-a.spec.ts` ~L157 y los de #21).
- [ ] (3) `./init.sh` completo en verde en el entorno de referencia. `git diff --name-only <base>...HEAD -- apps/web/tests/visual apps/web/tests/screenshots` vacío. Registrar ambos resultados en `progress/impl_design-system.md`.
