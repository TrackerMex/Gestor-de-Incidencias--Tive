---
feature: "ui-redesign"
status: approved
tags: [harness, spec]
---

# Requisitos — [[ui-redesign]]

> Feature #20 · TIV-20 · prioridad P1. Rediseño del tablero para identificar lo urgente, entender cada incidencia y consultar todos los datos desde móvil y PC. R-ids inmutables tras la aprobación. Al aprobarse, [design.md](design.md) será la referencia visual. Las specs anteriores siguen siendo el contrato funcional. [Feature #20](../../feature_list.json) · [Maqueta actual](../../docs/design/maqueta.md)

| Criterio de aceptación | Requisitos |
| --- | --- |
| Un sistema visual, jerarquía por pantalla y español de México | R1, R3–R9 |
| Todos los datos, acciones y permisos vigentes | R2–R9 |
| Adaptación entre 360 y 1920 px | R10 |
| Accesibilidad, movimiento y rendimiento | R11–R12 |
| Evidencia visual y regresión | R13 |

## Requisitos funcionales

### Sistema visual y conservación

- **R1**: WHEN se presenta cualquier pantalla, THE SYSTEM SHALL aplicar los tokens y las superficies de [design.md](design.md#sistema-visual). Cabecera, navegación y contenido tienen márgenes laterales alineados. Tablas, listas, formularios, alertas y KPIs conservan jerarquías distintas dentro de una misma familia de bordes y controles. Los títulos nombran su contenido y las acciones, los estados vacíos y los errores usan español de México llano. La revisión visual comprueba que no aparecen gradientes morados, glassmorphism, emojis decorativos ni cuadrículas de tarjetas idénticas para contenidos distintos.
- **R2**: WHEN un usuario abre una pantalla o cambia su ancho, tema o sesión, THE SYSTEM SHALL mantener disponibles todos los datos, acciones y estados del [inventario](design.md#inventario-y-jerarquía-por-pantalla) para su rol, con las mismas rutas y reglas de negocio. Los datos secundarios se pueden agrupar o desplegar mediante controles accesibles. Preserva la proyección pública, permisos, auditoría, zona `America/Mexico_City`, consulta Tive vía backend y sincronización «Solo lectura» donde correspondan. El rediseño no modifica la cuenta configurada de Omnisource, el comportamiento de `TIVE_READ_ONLY` ni los contratos de API, SSE o almacenamiento. [Tablero #11](../web-dashboard/requirements.md) · [Auth #9](../auth-roles/requirements.md) · [Solo lectura](../webhook-live-test/amendment-omnisource-readonly.md)

### Pantallas

- **R3**: WHEN se abre Monitoreo o se selecciona una incidencia, THE SYSTEM SHALL mostrar primero la situación de guardia y la cola. Con selección, la franja y el encabezado del detalle muestran severidad, dispositivo, evento y estado antes de protocolo, historial y telemetría. Conserva cola, mapa, bitácoras, controles de voz, operativa y cierre guiado según el inventario. Tras un alta SSE se mantiene la selección o señalización de #19, con protección de foco, borradores y diálogos. [Consola #16](../ui-console/requirements.md) · [#19 R3–R9](../prototype-extras/requirements.md) · [Cierre guiado #17](../ui-extensions/requirements.md)
- **R4**: WHEN se abre Histórico o se cambia un filtro, THE SYSTEM SHALL presentar el criterio activo y el listado antes de sus datos secundarios. Conserva búsqueda, vistas guardadas, filtros, paginación, exportación autorizada y acceso al detalle. En formato angosto cada dato de la fila tiene una etiqueta visible y las acciones siguen disponibles con teclado y toque. [Filtros #14](../dashboard-filters/requirements.md)
- **R5**: WHEN se abre Analítica, THE SYSTEM SHALL ordenar la vista por periodo, siete KPIs, evolución/distribuciones y rankings. Conserva los conteos de dispositivos de #19 aunque haya lecturas y cero incidencias. Gráficas, valores y tablas accesibles presentan unidad, periodo y zona donde corresponda. Preserva carga, error con reintento, ausencia de datos y descarte de respuestas obsoletas. [Analítica #15](../analytics/requirements.md) · [#19 R1–R2](../prototype-extras/requirements.md)
- **R6**: WHEN un admin abre Administración, THE SYSTEM SHALL mostrar la sección activa y su tarea principal antes del detalle, con acceso a Auditoría, Catálogo, Usuarios y Conciliación. Mantiene búsqueda y cursor de auditoría, edición del catálogo, resumen vigente de usuarios y roles, y estado y acción de conciliación. Cambiar el ancho no oculta campos de una fila ni concede permisos adicionales. [#16](../ui-console/requirements.md) · [Auditoría #18](../audit-and-tive-live/requirements.md)
- **R7**: WHEN se abre Login o se pide volver a iniciar sesión, THE SYSTEM SHALL presentar propósito, formulario y retorno al tablero público en ese orden. Se distinguen credenciales inválidas, sesión expirada y envío en curso. Campos, mensajes y botón quedan alcanzables con teclado o con el teclado virtual abierto, con el foco y el retorno de la sesión existentes. [Auth #9](../auth-roles/requirements.md)
- **R8**: WHEN se abre Modo muro, THE SYSTEM SHALL presentar estado de conexión, reloj de México y KPIs antes de la lista de críticas, mapa de abiertas y últimos eventos. A 1920 × 1080 se reconocen esas regiones en la primera vista. La lista y la cinta muestran todos los elementos de su proyección mediante ajuste de líneas o desplazamiento vertical cuando se necesite. Conserva actualización SSE, leyenda y atribución OSM, avisos de desactualización y el modo público sin acciones operativas. [Modo muro #17](../ui-extensions/requirements.md)
- **R9**: WHEN se usa Guardia móvil, THE SYSTEM SHALL poner las críticas sin atender antes de las tarjetas. La navegación inferior mantiene Alertas, Mapa, Histórico y Turno, con pestaña activa visible y contenido de la última fila alcanzable. Conserva «Ver detalle», «Atender» con permiso, retorno a la pestaña previa y el Histórico de resueltas con sus filtros. Analítica, Administración cuando corresponda y sesión siguen accesibles desde el menú global. [Guardia móvil #17](../ui-extensions/requirements.md)

### Verificación transversal

- **R10**: WHILE una pantalla se usa entre 360 y 1920 px, THE SYSTEM SHALL respetar los [layouts por ancho](design.md#layouts-por-ancho), sin desplazamiento horizontal de página, tablas, listas, formularios o diálogos ni recortes de datos. Los identificadores y nombres largos se ajustan en varias líneas o se muestran íntegros mediante un control alcanzable. El mapa conserva paneo propio. Los controles táctiles principales tienen un área de al menos 44 × 44 px y las barras fijas no cubren el contenido ni el foco.
- **R11**: WHEN se verifica una pantalla con teclado, lector de pantalla o axe, THE SYSTEM SHALL satisfacer WCAG 2.2 AA, incluidos contraste y reflujo, con cero hallazgos `serious` o `critical` de axe en los estados capturados. El foco es visible, tiene orden lógico y vuelve al origen al cerrar un diálogo. Severidad, selección y estado tienen una indicación adicional al color. Se verifica manualmente el foco, el teclado y el equivalente a 320 px CSS. [Contraste de texto](https://www.w3.org/WAI/WCAG22/Understanding/contrast-minimum.html) · [Contraste no textual](https://www.w3.org/WAI/WCAG22/Understanding/non-text-contrast.html) · [Reflujo](https://www.w3.org/WAI/WCAG22/Understanding/reflow.html)
- **R12**: WHEN la interfaz responde a un gesto, actualiza datos o cambia de estado, THE SYSTEM SHALL mantener las microinteracciones del [diseño](design.md#movimiento-y-rendimiento), con estado legible inmediato y sin desplazar el foco ni saltar a otra posición por decoración. Con `prefers-reduced-motion: reduce` suprime la animación decorativa y preserva la señal visual y los datos. En la prueba de carga con fixture local, los cambios de layout acumulados (CLS) se mantienen en 0.10 o menos a 390 y 1440 px.
- **R13**: WHEN se verifica la entrega, THE SYSTEM SHALL guardar capturas Playwright deterministas de la [matriz visual](design.md#matriz-de-verificación) en ambos temas, con evidencia de revisión humana. Los fixtures representan tipos de Omnisource, incluidos `ShipmentStopped`, `ShipmentArriveDepart` y `Light`, con valores anonimizados y teselas simuladas. La suite e2e existente pasa con los mismos escenarios, expectativas y aserciones. En sus casos existentes solo se permite actualizar selectores.

## Fuera de alcance

- Cambios de API, negocio, permisos, almacenamiento, clasificación de alertas, sincronización y despliegue. Nuevas operaciones de administración o nuevas métricas.
- Recursos y animaciones de landing: hero, fotos decorativas, secciones de altura fija, shaders y efectos promocionales.

## Aprobación

- [x] Aprobado por humano (fecha: 2026-12-08)
