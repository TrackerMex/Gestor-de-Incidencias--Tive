---
feature: "console-triage-fixes"
status: draft        # draft | approved
tags: [harness, spec]
---

# Tareas — [[console-triage-fixes]]

> Disciplina TDD. Cada tarea corresponde a un requisito de [[requirements]] y
> tiene siempre los mismos 3 sub-items, en este orden. Los tests nombran el R-id
> con el número de la feature (`R1 (#21): …`). Ver [[design]] para las técnicas
> de verificación de cada requisito.

## R1 — `oldestUnattended` es la `open` más antigua (desempate por `id`)

- [ ] (1) Escribir el test que falla para R1 en `dashboard-kpis.integration.test.ts` (`R1 (#21)`). La siembra lleva tres o más incidencias `open` con aperturas distintas, más una `in_progress` y una simulación más antiguas. Cubre también un empate de `opened_at` y un filtro `alertType` que deja fuera a la más antigua. Se espera el ID y la apertura de la más antigua `open`; hoy devuelve la más reciente.
- [ ] (2) Implementación mínima en `getKpis`: una sola fila de origen ordenada por `openedAt ASC, id ASC` con `LIMIT 1`, de la que salen ID y apertura.
- [ ] (3) Refactor con los tests en verde. Quitar las subconsultas duplicadas y revisar que el test de #14 R2 sigue igual.

## R2 — meta y `overTarget` de la misma incidencia; la meta no elige

- [ ] (1) Escribir el test que falla para R2 (`R2 (#21)`), con aperturas relativas a `now`:
  - la más antigua tiene una meta amplia no vencida y la más reciente una meta corta vencida: se espera la más antigua con `overTarget = false`;
  - la más antigua no tiene entrada en el catálogo: se espera `targetMinutes = null` y `overTarget = false`.
- [ ] (2) Implementación mínima: `LEFT JOIN` de `alert_catalog` por el tipo de la fila elegida en R1.
- [ ] (3) Refactor con los tests en verde.

## R3 — Monitoreo, Guardia y Modo muro muestran la antigüedad de la más antigua

- [ ] (1) Escribir el e2e que falla para R3 en `apps/web/tests/console-triage-fixes.spec.ts`, con API y Postgres reales. La siembra lleva dos críticas `open`, de hace unas 3 h y de hace unos 10 min. Se comprueba la franja de KPIs a 1440 px, `/muro` y Guardia a 390 px.
- [ ] (2) Implementación mínima: no debería hacer falta código de cliente más allá de R1. Si algún consumidor reordena o recalcula, corregirlo.
- [ ] (3) Refactor con los tests en verde.

## R4 — el refresco de la misma incidencia no pasa por «Cargando…» ni pierde el foco

- [ ] (1) Escribir el e2e que falla para R4:
  - antes de la señal, el foco está en un paso, la sección «Protocolo» lleva un atributo `data-` y un `MutationObserver` vigila «Cargando…»;
  - la señal se provoca insertando una lectura;
  - tras la lectura nueva, se comprueba que el atributo sigue, que no apareció «Cargando…» y que el foco no se movió.
- [ ] (2) Implementación mínima en `Detail.svelte`: `load()` no pone `loading` cuando ya se muestra un detalle del mismo `id`.
- [ ] (3) Refactor con los tests en verde. Comprobar que la gráfica no se duplica y que `r10-live.spec.ts` sigue en verde.

## R5 — conciliación de marcas por texto y ordinal, incluidas las hechas durante la petición

- [ ] (1) Escribir los tests que fallan para R5:
  - unitarios en `apps/web/src/lib/protocol-marks.test.ts`: protocolo igual, reordenado, con pasos añadidos, retirados o de texto editado, y con duplicados;
  - e2e de cambio de protocolo: `UPDATE alert_catalog` más una lectura;
  - e2e de una marca durante la petición retenida con `page.route`.
- [ ] (2) Implementación mínima: crear `apps/web/src/lib/protocol-marks.ts` y aplicarlo en `Detail.svelte` al llegar la respuesta, con las marcas de ese momento.
- [ ] (3) Refactor con los tests en verde.

## R6 — otra incidencia (o volver a una ya vista) empieza sin marcas

- [ ] (1) Escribir el e2e para R6: marcar en A, abrir B (sin marcas) y volver a A (sin marcas). Hoy probablemente ya pasa, así que debe quedar como protección frente a la nueva rama de refresco.
- [ ] (2) Implementación mínima: `Detail` guarda el `id` del detalle mostrado y reinicia las marcas si cambia sin montarse de nuevo.
- [ ] (3) Refactor con los tests en verde.

## R7 — si el refresco falla, se conserva lo anterior con aviso y «Reintentar»

- [ ] (1) Escribir el e2e que falla para R7:
  - `page.route` responde `503` una vez al detalle y se provoca una señal;
  - siguen el detalle y las marcas, y aparece el aviso `role="status"` con «Reintentar»;
  - con otra señal correcta, el aviso desaparece.

  Cubrir también que un `404` del detalle muestra «Incidencia no encontrada».
- [ ] (2) Implementación mínima: estado de «refresco fallido» en `Detail.svelte`, con el texto aprobado y el botón «Reintentar».
- [ ] (3) Refactor con los tests en verde. Comprobar que un fallo atrasado no muestra el aviso después de una respuesta correcta posterior.

## R8 — el cierre guiado recibe las marcas conservadas y las envía

- [ ] (1) Escribir el e2e que falla para R8, con sesión de monitorista:
  - marcar 2 de 3 pasos, provocar una señal y abrir el cierre guiado;
  - comprobar «2 de 3 pasos» y las casillas;
  - con `page.waitForRequest`, comprobar `protocol.steps[].checked` en el `POST` de resolución.
- [ ] (2) Implementación mínima: no debería requerir cambios en `GuidedCloseDialog.svelte` más allá de R4 y R5. Si los requiere, limitarlos a la primera apertura.
- [ ] (3) Refactor con los tests en verde.

## R9 — marca persistente de la fila seleccionada (fondo `--selected` y barra de 4 px de `--accent`)

- [ ] (1) Escribir el e2e que falla para R9, a 1440 px en claro y oscuro:
  - los estilos calculados de la fila seleccionada coinciden con `--selected` y con la barra de `--accent`;
  - ninguna otra fila los tiene;
  - todo se mantiene tras una señal SSE.
- [ ] (2) Implementación mínima: reglas de selección en los estilos con alcance de `Console.svelte`, con `[aria-current='page']` y sombra interior, y eliminación de la regla muerta `.q-row[aria-current="true"]` en `app.css`.
- [ ] (3) Refactor con los tests en verde.

## R10 — selección distinguible del puntero, el foco y el resaltado de alta

- [ ] (1) Escribir el e2e que falla para R10, en ambos temas:
  - fila seleccionada frente a no seleccionada, en reposo, con `hover()` y con `focus()`;
  - una fila con `new-arrival`;
  - selección y `new-arrival` a la vez, si se puede provocar; si no, que lo cubra la revisión de las reglas.
- [ ] (2) Implementación mínima: variantes «seleccionada bajo el puntero» y «seleccionada con alta» en `Console.svelte`.
- [ ] (3) Refactor con los tests en verde.

## R11 — sin regresiones; capturas regeneradas y revisadas

- [ ] (1) Ejecutar `./init.sh` completo antes de regenerar capturas y anotar qué falla. Los e2e de capturas se escriben siempre, así que el «rojo» aquí es el diff de las imágenes.
- [ ] (2) Regenerar las capturas afectadas con los specs existentes y listar en `progress/impl_console-triage-fixes.md` las que cambian, con ancho, tema y motivo.
- [ ] (3) `./init.sh` completo en verde. El humano revisa las capturas antes del cierre.
