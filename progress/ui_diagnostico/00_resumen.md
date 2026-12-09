# 00 · Resumen del diagnóstico de UI (leader)

- **Fecha:** 2026-12-09 · **Rama:** `chore-ui-skills` · **Alcance:** `apps/web/src`, solo lectura.
- **Material:** las 136 capturas de #20 (`apps/web/tests/screenshots/ui-redesign/`) y el código. No se levantó la app.
- **Foco del humano:** legibilidad de la consola, móvil y Modo muro, mantenibilidad del CSS, consistencia visual.
- **Impeccable:** sin login, sin hooks y con la telemetría desactivada.

| Reporte | Revisor | Resultado |
|---|---|---|
| [01_audit_impeccable.md](01_audit_impeccable.md) | Claude + Impeccable `audit` | **12/20**, «aceptable, requiere trabajo». 25 hallazgos (A-xx) |
| [02_critique_impeccable.md](02_critique_impeccable.md) | Claude + Impeccable `critique` | **26/40** en heurísticas de Nielsen, «aceptable». 35 hallazgos (C-xx) |
| [03_inventario_design_system.md](03_inventario_design_system.md) | Claude + tailwind-design-system / Svelte | 22 hallazgos (D-xx), arquitectura objetivo y plan en 6 fases |
| [04_revision_codex.md](04_revision_codex.md) | Codex (solo lectura) | 17 hallazgos (UI-xx) |

## Veredicto

El rediseño #20 es una buena base y **no hace falta otro rediseño**. Los cuatro revisores coinciden en lo que funciona: dos temas completos, contraste AAA en los tokens de texto, IBM Plex con cifras tabulares, controles de 44 px y un cierre guiado claro.

Los problemas son de **ejecución**. Los tokens de #20 solo se adoptaron en las pantallas secundarias (Muro, Analítica, Admin y Login). Las dos pantallas que más se usan, Consola y Detalle, siguen con valores sueltos, y ahí aparecen los defectos medidos.

## 1. Bugs funcionales (confirmados por el leader en el código)

| Bug | Evidencia | Destino |
|---|---|---|
| «Más antigua sin atender» muestra la incidencia **más reciente** (UI-01) | `drizzle-dashboard-repository.ts:240`: `ORDER BY openedAt DESC`. El test solo tiene una incidencia abierta | **#21 `console-triage-fixes`** |
| Cada señal SSE recarga el detalle y **borra los pasos del protocolo** ya marcados (UI-02) | `App.svelte:139` → `Detail.svelte:226` → `load()` → `checkedSteps = … false` (`:215`) | **#21** |
| La fila seleccionada de la cola **no se marca** (UI-06, A-02, C-01) | `Console.svelte:581` emite `aria-current="page"` y `app.css:276` espera `"true"` | **#21** |

Codex encontró otros defectos de lógica que **el leader no ha verificado todavía**. Son candidatos para una segunda feature de correcciones:

| ID | Hallazgo | Revisores |
|---|---|---|
| UI-05 | Los filtros de Histórico se filtran a Alertas en Guardia sin mostrarse: el aviso puede decir «hay críticas» con la lista vacía | Codex |
| A-10 | «Tiempo sin cerrar» nunca se pone en rojo: `.card-valor` con scope (`Detail.svelte:944-949`, `color: var(--text)`) pisa el `.age-late` global (`app.css:249`) por especificidad. **Verificado por el leader** | Audit |
| UI-09 | «Tiempo sin cerrar» sigue contando en incidencias resueltas, con «:00» falso; cada pantalla mide la espera distinto | Codex (+ C-14) |
| UI-08 | La cola dice «Severidad · antigüedad», pero ordena por apertura descendente | Codex |
| UI-17 | Las notas de Analítica («Meta: 5 min», «Resueltas dentro de la meta») no describen lo que se calcula | Codex |
| A-06 | La atribución «© OpenStreetMap» queda tapada por los paneles de Leaflet en el mapa de contexto (requisito de licencia) | Audit (+ D-20) |

## 2. Hallazgos en los que coinciden varios revisores, por foco

### Legibilidad de la consola

| Hallazgo | Prioridad | Revisores |
|---|---|---|
| La cola tiene poca densidad útil: unas 1,5 tarjetas a 1440×900 y el tipo repetido en el título y en «Tipo», sin scroll propio | P1 | A-09 · C-03 · UI-13 |
| Las filas de la cola se anuncian solo por su UUID en lectores de pantalla (WCAG 2.5.3, nivel A) | P1 | A-01 · UI-07 |
| Hay texto de 10–11 px en chips de severidad, IDs, etiquetas y bitácora, y se usa monoespaciada para prosa | P2 | A-15 · C-03 |
| El indicador del webhook es una región `status` que cambia cada segundo y compite con los avisos por voz | P1 | A-07 |
| «Sin atender» tiene menos peso visual que «En progreso» | P2 | C-04 |

### Móvil y Modo muro

| Hallazgo | Prioridad | Revisores |
|---|---|---|
| Entre 768 y 1279 px, con el detalle abierto, la cola se oculta pero deja una columna vacía de 260–300 px | P1 | A-04 · C-02 · UI-04 |
| El detalle en móvil (≤480 px) queda sin margen lateral | P1 | A-03 · C-11 · UI-10 |
| El encabezado móvil ocupa entre el 25 y el 37 % del alto y en Guardia solo se ven unas 1,5 tarjetas | P1 | A-16 · C-12 · C-13 |
| Hay dos barras inferiores: la de Guardia y la del shell, que ofrece «Modo muro» en un teléfono | P2 | A-17 · C-18 · UI-10 |
| El muro no escala para leerse a distancia: solo los KPI y el reloj son grandes, la lista crítica va a 13–16 px | P1 | A-08 · C-16 · UI-11 |
| Los pines del mapa en tema oscuro tienen un contraste de 1,04–1,36:1 sobre las teselas (WCAG 1.4.11 exige 3:1) | P1 | A-05 · C-15 · UI-12 |
| Las listas del muro se cortan con scroll interno y sin indicar cuántas quedan fuera | P2 | A-21 · UI-11 |

### Consistencia visual

| Hallazgo | Prioridad | Revisores |
|---|---|---|
| Hay 3 o 4 formas de mostrar la severidad (consola, Guardia, muro, mapas) | P2 | A-13 · C-22 · D-08 |
| Un mismo tipo de alerta aparece con tres nombres: `ShipmentStopped`, «Envío detenido» y «Detención de envío» | P1 | A-14 · C-17 · UI-14 |
| El KPI de resueltas se llama «Cerradas en el turno» en la consola y «Resueltas en el turno» en el muro | P2 | A-14 · C-23 |
| «Seleccionado» se ve de 6 maneras; en tema claro el *hover* es igual a `--panel2` y no da respuesta | P1 | D-06 · A-12 · C-24 |
| Los márgenes de la consola no siguen el contenedor común: 40 frente a 80 px a 1920 | P2 | D-11 · C-32 · UI-15 |

### Mantenibilidad del CSS

| Hallazgo | Prioridad | Revisores |
|---|---|---|
| Hay dos generaciones de CSS: 11 de los 16 componentes con `<style>` no usan ningún token de escala (unos 370 px sueltos) | P1 | A-20 · D-03 · C-29 · UI-15 |
| No hay un botón base: 18 reglas de botón en 7 archivos | P1 | D-05 · UI-16 |
| Escala tipográfica fragmentada: 14 tamaños frente a los 7 de #20; 84 de 93 `font-size` están en px | P1 | D-04 |
| Tailwind 4 solo aporta Preflight y una utilidad; no hay `@theme` | P2 | D-12 |
| Los colores sí están tokenizados: los hex sueltos son fallbacks que nunca se aplican. Solo quedan vivos `#2563eb` en la gráfica y 2 fondos de diálogo | P2 | D-09 · A-11 · C-08 |

## 3. Riesgo que bloquea un refactor de CSS (P0)

- **No hay regresión visual automática (D-01).** Los tests de Playwright **sobrescriben** las capturas; no hay ningún `toHaveScreenshot`. Un refactor «sin cambio visual» no tiene hoy red de seguridad.
- **Un test lee el texto de las reglas CSS (D-02).** `tests/ui-theme.spec.ts:72-90` fallará en cuanto `.chip`, `.sev` o `.kpi-valor` usen tokens, aunque el aspecto no cambie.

El leader verificó ambos: 0 usos de `toHaveScreenshot` frente a 18 llamadas a `page.screenshot` en `apps/web/tests`, y `ui-theme.spec.ts` guarda `rule.style.cssText` del CSSOM.

Afecta también a #21: el bug 3 toca `app.css:276`, y sus capturas se regeneran sin compararse.

## 4. Secuencia recomendada

1. **#21 `console-triage-fixes`** (TIV-21): sus tres bugs. La spec está en redacción. Va primero para que las referencias del design system ya incluyan su cambio (D-R9).
2. **Feature nueva `design-system`** (siguiente ID libre, #22): el plan de [03 §4](03_inventario_design_system.md).
   - Fase 0: red de seguridad (huella de estilos computados y comparación de PNG); reescribir el test de CSSOM.
   - Fases 1–3: tokens en capas con puente `@theme`, adopción de tokens y componentes base. **Sin cambio visual.**
   - Fase 4: consolidación visual por lotes, cada uno con capturas antes y después y aprobación humana. Aquí entran el hueco de 768–1279, los márgenes, el muro, la severidad, la selección y el *hover*.
   - Fase 5: reglas en `docs/` y un lint de diseño.
3. **Segunda feature de correcciones** con los defectos de lógica de §1 que no entran en #21 (UI-05, A-10, UI-09, UI-08, UI-17, A-06), después de verificarlos.
4. **Accesibilidad y texto** (nombres accesibles, región `status`, glosario de tipos y KPIs): pueden ir dentro de la Fase 4 o en una feature propia.

## 5. Decisiones que necesita el humano

Las detalladas están en [03 §5](03_inventario_design_system.md). Las que más condicionan el plan:

1. ¿Se confirma la secuencia de §4 y que la feature de design system sea la #22?
2. **Tailwind:** ¿se queda como Preflight + puente `@theme` (recomendado) o se adoptan también sus utilidades?
3. **Nombres de token:** ¿se conservan `--panel`, `--muted`, etc. (308 usos), como recomienda el inventario?
4. **Muro:** ¿hay que validar la lectura desde el puesto más lejano de la sala antes de fijar su escala?
5. **Tipos de alerta:** ¿la lectura operativa usa siempre la etiqueta del catálogo y el código de Tive queda solo como dato secundario?
6. **Capturas en CI:** ¿referencias de píxel por plataforma, o basta con la huella de estilos computados más una revisión manual?

## 6. Lo que nadie pudo comprobar

- La lectura del muro a distancia real y su contraste sobre mapas reales.
- Los estados que no aparecen en las capturas: varias críticas a la vez, reconexiones del SSE, errores y vacíos durante un turno.
- La prueba manual con lector de pantalla, teclado, zoom y dispositivos reales.
- El orden de apilamiento de Leaflet sobre el menú de avisos (D-20, A-06), que es una hipótesis sin probar en navegador.
