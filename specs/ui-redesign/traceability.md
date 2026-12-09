---
feature: "ui-redesign"
status: draft
tags: [harness, spec]
---

# Trazabilidad — [[ui-redesign]]

| Requisito | Test (archivo::nombre) | Commit (hash + mensaje) |
| --- | --- | --- |
| R1 | `ui-redesign-a.spec.ts::R1 R2 R5–R8 R10 R11 R13: matriz {ancho} {tema}`. `ui-theme.spec.ts::tokens: base 14px, radios 6/8/4 y escala KPI en la hoja` y `R6: alterna data-theme, cambia colores y persiste tras recargar`. | `6158349` · `29ae9e0` |
| R2 | `ui-redesign-a.spec.ts::R1 R2 R5–R8 R10 R11 R13: matriz {ancho} {tema}`. `admin-catalog.spec.ts::monitorista y anónimo no ven ni acceden a la vista`. `ops-readonly.spec.ts::read_only muestra «Solo lectura» en --muted, sin reintento, y Atender sigue activo`. | `6158349` · `29ae9e0` |
| R3 | `ui-console.spec.ts::R3: tarjetas, protocolo con progreso y mapa en contexto` y `R3: bitácora en línea de tiempo y aviso sin sesión`. `prototype-extras-console.spec.ts::R4: el alta visible selecciona el detalle sin entrada en el historial ni robo de foco`. `ui-extensions.spec.ts::R7 R8 R10 R14 R15 R16: cierre guiado {tema}`. | `29ae9e0` |
| R4 | `dashboard-filters.spec.ts::chips sincronizan la URL y los KPIs siguen al filtro` y `búsqueda y filtros combinables se comparten por URL`. `dashboard-export.spec.ts::con sesión descarga el .xlsx con los filtros activos`. | `29ae9e0` |
| R5 | `ui-redesign-a.spec.ts::R1 R2 R5–R8 R10 R11 R13: matriz {ancho} {tema}`. `analytics.spec.ts::periodos, KPIs, gráficas en Hora de México y tablas`, `R2: tres KPIs con solo lecturas, dos temas y teclado a 360 px` y `R2: una respuesta atrasada no pisa los KPIs vigentes y un error no muestra ceros`. | `6158349` |
| R6 | `ui-redesign-a.spec.ts::R1 R2 R5–R8 R10 R11 R13: matriz {ancho} {tema}`. `admin-catalog.spec.ts::admin edita y guarda severidad, pasos y meta con confirmación`. `audit-tive-live.spec.ts::R5: buscar vuelve a la primera página y Siguiente sigue el cursor`. `reconciliation.spec.ts::«Conciliar ahora» acepta con 202, sondea y muestra el fin`. | `6158349` |
| R7 | `ui-redesign-a.spec.ts::R7 R10 R11: diálogo de sesión a 320 px, foco inicial y retorno con Escape`. `ui-login.spec.ts` (normal, error, expirada y enviando). | `6158349` |
| R8 | `ui-redesign-a.spec.ts::R1 R2 R5–R8 R10 R11 R13: matriz {ancho} {tema}`. `ui-extensions.spec.ts::R1 R5 R6 R14 R15 R16: muro público {tema}`. `ui-console.spec.ts::R1: el enlace de Modo muro abre la vista y se puede volver por historial`. | `6158349` · `29ae9e0` |
| R9 | `ui-extensions.spec.ts::R11 R12 R13 R14 R15 R16: Guardia {tema}`. `ui-responsive.spec.ts::a 360px todo cabe sin scroll horizontal`. | `29ae9e0` |
| R10 | `ui-redesign-a.spec.ts::R1 R2 R5–R8 R10 R11 R13: matriz {ancho} {tema}`. `r12-keyboard.spec.ts::todo con teclado y sin desplazamiento horizontal`. `ui-responsive.spec.ts::a 1024px apila en orden y sin desplazamiento` y `a 360px todo cabe sin scroll horizontal`. | `6158349` · `29ae9e0` |
| R11 | `ui-redesign-a.spec.ts` (axe en matriz y foco de diálogo). `ui-a11y.spec.ts::Main oscuro: axe sin serious/critical y foco visible` y `Main claro: axe sin serious/critical`. `ui-extensions.spec.ts` (axe de cierre y Guardia en ambos temas). | `6158349` · `29ae9e0` |
| R12 | `ui-redesign-a.spec.ts::R12: estabilidad del muro con SSE y movimiento reducido a {390,1440} px` (medición CLS en Modo muro). `r10-live.spec.ts::una lectura nueva actualiza el detalle y sobrevive a una desconexión` (regresión SSE en detalle. La Parte B carece de medición CLS). | `6158349` · `29ae9e0` |
| R13 | `ui-redesign-a.spec.ts::R1 R2 R5–R8 R10 R11 R13: matriz {ancho} {tema}`. `ui-a11y.spec.ts::capturas deterministas: Main, Analítica, Admin y Login`. `ui-extensions.spec.ts` (regresión de muro, cierre y Guardia). Matriz integrada en `apps/web/tests/screenshots/ui-redesign/`. | `6158349` · `29ae9e0` |

## Commits de implementación

- `6158349` — `feat(web): rediseño parte A — tokens, navegación, Analítica, Admin, Login y Muro (#20, TIV-20)`
- `29ae9e0` — `feat(web): rediseño parte B — Monitoreo, detalle, Histórico y Guardia móvil (#20, TIV-20)`

Los archivos de pruebas de la tabla están en `apps/web/tests/`. Evidencia de [Parte A](../../progress/impl_ui-redesign-a.md) y [Parte B](../../progress/impl_ui-redesign-b.md). El reviewer verifica el vínculo entre requisito, prueba y commit según [CHECKPOINTS C5](../../CHECKPOINTS.md).
