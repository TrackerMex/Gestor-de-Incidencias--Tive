---
feature: "tive-alert-presets"
status: approved        # draft | approved
tags: [harness, spec]
---

# Requisitos — [[tive-alert-presets]]

> Notación EARS. Cada requisito tiene id único R<n>, inmutable una vez aprobado.
> Ver [[design]] para las decisiones técnicas y [[../../docs/architecture|architecture]]
> para las reglas de arquitectura que la implementación debe respetar.

## Requisitos funcionales

- **R1**: WHEN el operador lista cuentas o inicia la CLI sin selección THE SYSTEM SHALL mostrar localmente nombre e ID de las cuentas accesibles y terminar sin consultar sus recursos.
- **R2**: WHEN el operador selecciona una o varias cuentas por ID THE SYSTEM SHALL validar los IDs contra el listado, informar los desconocidos y auditar una vez cada cuenta válida con su propio `x-tive-account-id`, sin compartir datos entre cuentas.
- **R3**: WHILE se ejecuta la auditoría THE SYSTEM SHALL permitir únicamente la autenticación OAuth y las lecturas GET enumeradas en [[design]], sin modificar la cuenta operativa, el entorno, la base de datos ni las incidencias.
- **R4**: WHEN se consulta una colección THE SYSTEM SHALL recorrer sus páginas hasta agotar resultados o alcanzar un límite documentado, informar solicitudes y duración por cuenta y conservar los datos parciales ante errores, sin atribuir ausencias a páginas sin leer.
- **R5**: WHEN se genera el inventario de presets THE SYSTEM SHALL registrar por preset un alias del identificador, activadores, umbrales, unidades, demoras, condiciones de activación, `notifyWhenActive`, `notifyAllCollaborators` y número de destinatarios de lista y detalle, distinguiendo datos ausentes de cero o falso.
- **R6**: WHEN se desconoce la cuenta de referencia THE SYSTEM SHALL buscar los diez nombres de [[design]] en las cuentas seleccionadas y proponer una candidata según las coincidencias. Solo en la referencia identificada deberá identificar coincidencias, duplicados, faltantes y adicionales, y contrastar batería, luz y destinatarios de «Alerta Luz y Batería» con la observación de plataforma. Con coincidencias parciales, empates o inventarios incompletos, informará la incertidumbre sin declarar faltantes hasta confirmar la cuenta y completar su inventario.
- **R7**: WHEN se inspeccionan dispositivos y tramos de envío THE SYSTEM SHALL clasificar por separado sus `alertPresetIds` como asignación identificada, lista vacía, referencia sin resolver o dato desconocido, conservando las coincidencias parciales sin trasladar asignaciones de un nivel al otro.
- **R8**: WHEN se evalúan las asignaciones THE SYSTEM SHALL informar por cuenta y por nivel cuántas entidades tienen evidencia de reglas de batería y de luz por separado, listar por alias las que carecen de evidencia para cada tipo y explicar el motivo. La protección efectiva y la entrega quedarán sin confirmar.
- **R9**: WHEN se leen alertas REST THE SYSTEM SHALL contabilizar por cuenta las vinculadas por `trigger.alertPresetId` a un preset conocido, las de ID sin resolver y las sin ID, separando esta evidencia de la recepción por webhook.
- **R10**: WHEN termina una auditoría THE SYSTEM SHALL generar por cuenta un JSON de evidencia y un informe Markdown con fecha, alcance, resultados, límites, errores y estado de las trece preguntas de [[design]], sin credenciales, identificadores reales, datos personales, ubicaciones ni cuerpos de respuesta en archivos o registros de diagnóstico.

## Fuera de alcance

- Selector en la interfaz administrativa, reglas internas, deduplicación, cambios en la ingesta y creación de incidencias.
- Escrituras en Tive, pruebas de envío o dispositivo, alta o disparo de webhooks y cambios de configuración.
- Certificar protección efectiva, inferir asignaciones por defecto o exigir acceso real a Tive para aprobar los tests.

## Aprobación

- [x] Aprobado por humano (fecha: 2026-12-15)
