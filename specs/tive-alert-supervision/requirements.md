---
feature: "tive-alert-supervision"
status: approved
tags: [harness, spec]
---

# Requisitos — [[tive-alert-supervision]]

Fase 2 de [[../tive-alert-presets/requirements|la auditoría de presets]]. El administrador puede averiguar qué revisar, en qué cuenta y con qué evidencia. Ver [[design]] para los criterios de clasificación y límites.

## Requisitos funcionales

- **R1**: WHEN alguien abre Administración o solicita datos de supervisión THE SYSTEM SHALL ofrecer «Supervisión de alertas Tive» únicamente a administradores y proteger cada ruta de API con 401 sin sesión y 403 sin autorización, antes de consultar Tive.
- **R2**: WHEN el administrador entra en la sección THE SYSTEM SHALL listar cuentas sin preselección y permitir elegir una, varias o todas. Solo «Auditar selección» inicia las lecturas de recursos. La API rechazará selecciones vacías o ajenas al listado autorizado y consultará cada cuenta elegida una vez.
- **R3**: WHILE se ejecuta la auditoría THE SYSTEM SHALL separar por cuenta los datos y las relaciones incluso con identificadores coincidentes, limitar el tráfico hacia Tive a OAuth y las lecturas de la fase 1 y mantener intactos la cuenta operativa, los webhooks, las reglas y las incidencias.
- **R4**: WHILE se consulta la selección THE SYSTEM SHALL mostrar por cuenta el progreso, la etapa y los resultados ya disponibles. Al finalizar mostrará estado, última lectura satisfactoria o «Sin lectura», duración, alcance y límites alcanzados. Una segunda pulsación no duplicará la ejecución.
- **R5**: IF una cuenta o recurso devuelve acceso denegado, falla o alcanza un límite THEN THE SYSTEM SHALL distinguir «Sin acceso», «Error» y «Parcial» de una consulta completa sin resultados, preservar los éxitos independientes e indicar qué faltó y cuándo se puede reintentar la cuenta afectada.
- **R6**: WHEN el administrador consulta el inventario de una cuenta THE SYSTEM SHALL mostrar nombres de presets, activadores, umbrales y unidades, demoras, etapas, indicadores de notificación y cantidades de destinatarios en lista y detalle, marcando discrepancias y distinguiendo valores ausentes de cero y falso.
- **R7**: WHEN se calcula la cobertura THE SYSTEM SHALL mostrar batería y luz por separado para cada dispositivo y tramo, con etapa, regla de origen, motivo y estado textual según [[design]]. Los conteos indicarán cuántas entidades se inspeccionaron. Una regla de tramo no contará como asignación directa del dispositivo.
- **R8**: WHEN se consultan envíos THE SYSTEM SHALL priorizar los activos, separar los terminados, próximos e indeterminados, y permitir identificar el envío, tramo y dispositivo afectados. Solo marcará una falta conjunta confirmada de regla para un tipo y etapa cuando ambas vías se hayan verificado sin regla aplicable.
- **R9**: WHEN se consultan las alertas REST de las últimas 24 horas THE SYSTEM SHALL mostrar el intervalo, los recuentos por fuente y los grupos de posibles duplicados con dos o más alertas distintas de presets distintos que coincidan en cuenta, dispositivo, envío, tipo e instante exacto de creación. Mostrará hora, presets y cantidad por grupo, separará evidencia insuficiente y mantendrá las alertas originales.
- **R10**: WHEN el administrador explora un resultado THE SYSTEM SHALL permitir cambiar de cuenta sin repetir lecturas, abrir el detalle desde los indicadores de cobertura y duplicados, buscar una entidad y filtrar por estado. Al cambiar de cuenta se limpiarán filtros y detalles previos. Se distinguirá una búsqueda sin coincidencias de un inventario vacío.
- **R11**: WHILE la vista esté abierta THE SYSTEM SHALL vincular cada resultado a la sesión y ejecución que lo originaron, descartar respuestas tardías, retirar los datos al perder permisos o salir y limitar las respuestas a los campos de [[design]]. Los secretos y las respuestas originales de Tive quedarán fuera del navegador y de los registros.
- **R12**: WHEN se usa la sección a 360, 768 o 1440 px en tema claro u oscuro THE SYSTEM SHALL conservar la navegación administrativa, permitir operarla por teclado con foco visible, anunciar progreso y errores, combinar texto y color y evitar desbordamiento horizontal de la página.

## Fuera de alcance

- Crear o editar presets, destinatarios, usuarios, permisos o asignaciones. Cambiar la cuenta que alimenta el tablero.
- Auditorías programadas, histórico persistente de ejecuciones, motor híbrido y supresión, fusión o cierre de alertas.
- Acreditar la recepción de webhooks o garantizar que una regla configurada se ejecutó. La evidencia procede de REST.

## Aprobación

- [x] Aprobado por humano (fecha: 2026-12-15)
