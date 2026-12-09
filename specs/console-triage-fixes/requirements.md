---
feature: "console-triage-fixes"
status: approved     # draft | approved
tags: [harness, spec]
---

# Requisitos — [[console-triage-fixes]]

> Feature #21 · TIV-21 · prioridad P1. Corrige tres fallos de la consola que el leader confirmó en el código el 2026-12-09. Salen del diagnóstico de UI ([04_revision_codex.md](../../progress/ui_diagnostico/04_revision_codex.md), hallazgos UI-01, UI-02 y UI-06).
> Notación EARS. Cada requisito tiene un id único R<n>, inmutable una vez aprobado. Ver [[design]] para las decisiones técnicas y [[../../docs/architecture|architecture]] para las reglas de capas.
> No cambian los contratos de `GET /api/dashboard/kpis`, del detalle ni del SSE de #11. Tampoco cambia el aspecto aprobado en [#20](../ui-redesign/design.md): solo se usan los tokens existentes.

| Criterio de aceptación (`feature_list.json`) | Requisitos |
|---|---|
| «Más antigua sin atender» es la incidencia `open` con `opened_at` más antiguo. ID, apertura y meta salen de la misma incidencia y un test con varias abiertas lo distingue | R1, R2, R3 |
| Una actualización en vivo no borra los pasos marcados ni devuelve el detalle a carga. Otra incidencia empieza sin marcas | R4, R5, R6, R7, R8 |
| Si el protocolo de la misma incidencia cambia, se conservan las marcas de los pasos que siguen presentes | R5 |
| La fila abierta en el detalle se distingue de forma persistente, en claro y oscuro, y de forma distinta al foco y al puntero | R9, R10 |
| Sin regresiones. Si cambian capturas, se regeneran y las revisa el humano | R11 |

## Aclaración de #14 R2 (decisión del humano, 2026-12-09)

[#14 R2](../dashboard-filters/requirements.md) define `oldestUnattended` como «la incidencia en `status = 'open'` más antigua respecto a la meta de #12». Esa frase admite varias lecturas. Desde el 2026-12-09 se interpreta así, con carácter vinculante para #14 y #21:

- **«Más antigua»** se mide solo por `opened_at`. Es la incidencia en `status = 'open'` que se abrió primero dentro del conjunto que dejan los filtros activos de #14 R1.
- **«Respecto a la meta»** significa que la meta de respuesta del catálogo de #12 de **esa misma incidencia** se informa en `targetMinutes` y decide `overTarget`. La meta no interviene en la elección: no se busca la incidencia más vencida ni la de menor margen.
- El texto aprobado de #14 no se edita, porque sus R-ids son inmutables. Esta sección es la referencia (ver pregunta 3).

El código actual de `getKpis` ordena por `opened_at DESC`, así que devuelve la incidencia abierta **más reciente**. Eso incumple las dos lecturas.

## Requisitos funcionales

### KPI «Más antigua sin atender» (UI-01)

- **R1**: WHEN cualquier visitante consulta `GET /api/dashboard/kpis`, con o sin los filtros de #14 R1, y el conjunto filtrado contiene al menos una incidencia en `status = 'open'`, THE SYSTEM SHALL devolver en `oldestUnattended` la incidencia de ese conjunto con el `opened_at` más antiguo.
  - **Empate:** si varias comparten ese `opened_at`, se elige la de `id` menor según el orden de `uuid` de PostgreSQL.
  - **Una sola incidencia:** `id`, `openedAt` y `elapsedMinutes` describen esa misma incidencia.
  - **Exclusiones:** no se eligen las incidencias `in_progress` o `resolved`, aunque se hayan abierto antes. Tampoco las que excluyen los filtros, incluidas las simulaciones en las vistas que las excluyen.
  - **Sin incidencias `open`:** `oldestUnattended` sigue siendo `null`. La forma de la respuesta no cambia.
  - **Verificación:** test de integración contra Postgres con al menos tres incidencias `open` de aperturas distintas. Incluye además una incidencia `in_progress` y una simulación más antiguas que todas, un caso de empate de apertura y un caso con filtro que deja fuera a la más antigua.
- **R2**: WHEN se calcula `oldestUnattended`, THE SYSTEM SHALL tomar `targetMinutes` de la meta de respuesta del catálogo de #12 para el tipo de alerta de la incidencia elegida en R1.
  - **Sin meta:** `targetMinutes` es `null` si el tipo no tiene entrada en el catálogo o la entrada no tiene meta.
  - **Vencimiento:** `overTarget` es verdadero solo si `targetMinutes` no es `null` y `elapsedMinutes ≥ targetMinutes`.
  - **La meta no elige:** una incidencia `open` más reciente con una meta menor, o ya vencida, no desplaza a la más antigua.
  - **Verificación:** test de integración donde la más antigua tiene una meta amplia aún no vencida (`overTarget = false`) y una más reciente tiene una meta corta ya vencida. Se espera la más antigua, con su meta. Otro caso: la más antigua no tiene entrada en el catálogo, así que `targetMinutes = null` y `overTarget = false`.
- **R3**: WHEN la franja de KPIs de Monitoreo, la vista Guardia o el Modo muro muestran «Más antigua sin atender» y hay varias incidencias `open`, THE SYSTEM SHALL presentar la antigüedad de la incidencia elegida en R1.
  - Donde la vista ya la muestra, presenta también su meta.
  - El cliente no reordena ni recalcula la elección.
  - **Verificación:** e2e con API y Postgres reales. Siembra dos incidencias críticas en `open`, abiertas hace unas 3 h y hace unos 10 min. Comprueba que las tres vistas muestran la antigüedad de unas 3 h.

### Refresco del detalle sin perder el avance del protocolo (UI-02)

Un **refresco de la misma incidencia** es cualquier lectura nueva del detalle de la incidencia que ya se está mostrando. Puede venir de un cambio de `reloadToken` (una señal SSE de cualquier incidencia, una reconexión o «Actualizar»), de «Reintentar», o de la recarga tras atender, observar, reprogramar, resolver o un conflicto `409`.

- **R4**: WHILE el detalle de una incidencia muestra sus datos, WHEN se produce un refresco de esa misma incidencia, THE SYSTEM SHALL mantener visible el detalle vigente hasta que llegue la respuesta.
  - Durante el refresco no muestra «Cargando…» y no retira ni recrea sus secciones.
  - Al llegar la respuesta, actualiza los datos en su sitio.
  - El foco del teclado se queda en el control que lo tenía.
  - **Verificación:** e2e que pone el foco en un paso del protocolo y provoca una señal SSE con una lectura nueva. Comprueba cuatro cosas: aparece la lectura nueva, «Cargando…» no se mostró en ningún momento, la sección «Protocolo» es el mismo nodo del DOM y el foco sigue en el mismo paso.
- **R5**: WHEN un refresco de la misma incidencia entrega su protocolo, THE SYSTEM SHALL conservar marcado cada paso que esté marcado al aplicar la respuesta y cuyo texto siga presente en el protocolo nuevo. Esto incluye las marcas hechas mientras el refresco estaba en curso.
  - **Pasos nuevos:** quedan sin marcar.
  - **Pasos retirados:** sus marcas se descartan.
  - **Progreso:** el contador «N de M pasos» y la barra de progreso reflejan el resultado.
  - **Identidad de un paso:** su texto exacto. Entre pasos de texto idéntico, cuenta además su orden de aparición. Un paso cuyo texto cambia cuenta como paso nuevo.
  - **Mismo protocolo:** se conservan todas las marcas.
  - **Verificación:**
    - Tests unitarios de la regla: protocolo igual, reordenado, con pasos añadidos, retirados o de texto editado, y con duplicados.
    - Un e2e que cambia los pasos del catálogo y provoca una señal SSE, y comprueba las marcas resultantes.
    - Otro e2e que marca un paso mientras la respuesta del detalle está retenida, y comprueba que la marca sobrevive.
- **R6**: WHEN el operador abre el detalle de una incidencia distinta de la que se muestra, THE SYSTEM SHALL mostrar su estado de carga inicial y todos sus pasos sin marcar.
  - También aplica al volver a una incidencia vista antes.
  - Las marcas no se guardan en el servidor ni en el navegador, ni pasan de una incidencia a otra.
  - **Verificación:** e2e que marca pasos en A, abre B y ve todos sus pasos sin marcar, y vuelve a A y la ve sin marcas.
- **R7**: IF un refresco de la misma incidencia falla, por un error de red o una respuesta de error del detalle o de la telemetría, THEN THE SYSTEM SHALL mantener visibles el detalle, la telemetría y las marcas anteriores.
  - **Aviso:** muestra un aviso no bloqueante con `role="status"`, el texto «No se pudo actualizar el detalle. Se muestran los últimos datos recibidos.» y un botón «Reintentar».
  - **Retirada:** el aviso desaparece en el siguiente refresco correcto.
  - **Casos que conservan su tratamiento actual:**
    - Si el detalle responde `404`, se muestra «Incidencia no encontrada».
    - Si la telemetría responde `not_found` o `invalid_request`, el detalle se actualiza, sus marcas se concilian según R5 y «Lecturas» muestra su error con «Reintentar».
  - **Verificación:** e2e que intercepta con `503` la siguiente petición del detalle y provoca una señal SSE. Comprueba que siguen el detalle y las marcas y que aparece el aviso. Al liberar la interceptación y provocar otra señal, el aviso desaparece.
- **R8**: WHEN un operador con permiso de cierre abre por primera vez el cierre guiado de la incidencia, después de uno o más refrescos de esa misma incidencia, THE SYSTEM SHALL presentar en el diálogo marcados exactamente los pasos marcados en el detalle.
  - La resolución enviada lleva esos mismos pasos como `checked`.
  - **Verificación:** e2e con sesión que marca dos de tres pasos, provoca una señal SSE y abre el cierre guiado. Comprueba «2 de 3 pasos», las casillas correspondientes y `protocol.steps[].checked` en la petición de resolución.

### Fila seleccionada en la cola (UI-06)

- **R9**: WHILE la cola y el detalle de una incidencia se muestran a la vez (Monitoreo a 1280 px o más), THE SYSTEM SHALL marcar la fila de esa incidencia, y solo esa, con tres señales:
  - el atributo `aria-current="page"`;
  - el fondo del token `--selected`;
  - una barra vertical de 4 px del token `--accent` en su borde izquierdo, que no desplaza el contenido de la fila.

  Condiciones adicionales:
  - **Temas:** la marca se aplica en tema claro y en tema oscuro.
  - **Refrescos:** la marca se mantiene tras los refrescos en vivo de la cola mientras la fila siga presente.
  - **Contraste:** la barra alcanza al menos 3:1 frente a `--selected` y frente a `--panel` en ambos temas.
  - **Verificación:** e2e a 1440 px en ambos temas. Compara los estilos calculados de la fila seleccionada con los tokens resueltos y comprueba que ninguna otra fila los tiene, antes y después de una señal SSE.
- **R10**: WHILE una fila de la cola está bajo el puntero, tiene el foco del teclado o está resaltada como alta nueva de #19 (`new-arrival`), THE SYSTEM SHALL mantener la marca de selección distinguible de esos estados:
  - **Puntero sobre la seleccionada:** conserva el fondo `--selected` y la barra.
  - **Puntero sobre otra fila:** la fila usa `--hover` y no muestra barra.
  - **Foco:** sigue siendo el contorno de 2 px de `--focus` separado 2 px. En una fila no seleccionada, el foco no añade barra ni fondo `--selected`.
  - **Resaltado de alta:** mantiene su anillo de 2 px de `--accent` en los cuatro lados, sin fondo `--selected` ni barra.
  - **Alta y selección a la vez:** se ven ambas marcas.
  - **Verificación:** e2e en ambos temas que compara los estilos calculados de una fila seleccionada y de otra no seleccionada, en reposo, bajo el puntero y con foco, y de una fila con `new-arrival`.

### Regresión y evidencia

- **R11**: WHEN se entrega la feature, THE SYSTEM SHALL pasar `./init.sh` completo: unitarios, integración y e2e, incluidos los axe existentes de Monitoreo con detalle.
  - IF las correcciones de R9 y R10 cambian capturas versionadas, THEN se regeneran en su ruta actual y se listan en `progress/impl_console-triage-fixes.md`, para que el humano las revise antes del cierre.
  - **Verificación:** la ejecución de `./init.sh` del implementer y la del reviewer, más el listado de capturas cambiadas.

## Fuera de alcance

- **Resto del diagnóstico de UI.** No entran los demás hallazgos: `progress/ui_diagnostico/01_audit_impeccable.md`, `02_critique_impeccable.md` y las demás filas de `04_revision_codex.md`. Tampoco los rediseños, los cambios de jerarquía, de textos o de distribución, el design system, `DESIGN.md` ni los tokens o colores nuevos.
- **Contratos.** No cambian `GET /api/dashboard/kpis`, el detalle ni el SSE de #11. Por ejemplo, las señales no pasan a indicar qué incidencia cambió.
- **Otros consumidores de `reloadToken`.** No cambia cómo reaccionan la cola, los KPIs, el panel de contexto, el mapa, Guardia ni Modo muro.
- **Persistencia de las marcas.** Las marcas del protocolo no se guardan fuera del detalle abierto (ni en el servidor ni en `localStorage`) ni se comparten entre operadores. Se registran solo al resolver con el cierre guiado, como hoy.
- **Cierre guiado ya abierto.** No se sincroniza con el detalle un cierre guiado que está abierto, ni uno reabierto tras cerrarlo sin resolver. Se mantiene el comportamiento de #17.
- **Indicador de refresco.** No se añade un indicador visual de «actualizando» durante un refresco.
- **Catálogo y otros KPIs.** No cambian la meta del catálogo, su resolución por tipo, la regla de `overTarget`, los demás KPIs ni el orden de la cola.
- **Guardia.** El aviso «Más antigua sin atender» de Guardia solo aparece con críticas sin atender. No se cambia esa condición.
- **Colores forzados.** No se da soporte a `forced-colors` para la marca de selección.

## Preguntas para el humano

1. **Volver a una incidencia ya vista.** R6 la abre sin marcas, como hoy, porque las marcas no se guardan. *Recomendación:* mantenerlo así. Guardar marcas entre visitas sería otra feature.
2. **Texto del aviso de R7.** *Recomendación:* «No se pudo actualizar el detalle. Se muestran los últimos datos recibidos.» con el botón «Reintentar». Sigue el mismo tono que el aviso del cierre guiado («No se pudo actualizar el estado. Tus campos se conservaron.»).
3. **Nota en #14.** ¿Se añade en `specs/dashboard-filters/requirements.md` una nota no normativa que apunte a la aclaración de esta spec? *Recomendación:* sí. Que la escriba el leader en una línea al cerrar #21, sin tocar los R-ids de #14.
4. **Marca de selección (R9).** La propuesta es fondo `--selected` con una barra de 4 px de `--accent` a la izquierda. *Recomendación:* aprobarla y validarla en las capturas regeneradas (R11). Las alternativas descartadas están en [[design]].

**Respuesta del humano (2026-12-09):** se aceptan las cuatro recomendaciones tal como están redactadas.

## Aprobación

- [x] Aprobado por humano (fecha: 2026-12-09) ← usar YYYY-MM-DD; gate obligatorio antes de implementar
