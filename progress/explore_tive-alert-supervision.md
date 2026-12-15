# TIV-29 · Supervisión de alertas Tive

La fase 2 parte de la herramienta de [TIV-28](../docs/tive/auditoria-presets.md) en `8c25805`. El usuario pidió seleccionar cuentas para auditar y separar los resultados por cuenta. La consulta será manual. La cuenta del tablero operativo permanece intacta.

## Decisiones que debe poder tomar el administrador

| Pregunta | Evidencia que necesita | Error que se debe evitar |
|---|---|---|
| ¿Qué envío requiere atención hoy? | Estado del envío, tramo aplicable, dispositivo vinculado y reglas de batería y luz por etapa | Confundir un tramo histórico sin asignación con un envío activo en riesgo |
| ¿Faltan reglas? | Asignaciones directas y del tramo, datos omitidos, permisos y estado de la consulta | Clasificar como desprotegido un dispositivo que solo tiene reglas en su envío |
| ¿Por qué se repite el aviso? | Tipo, hora de creación, presets distintos y cantidad de alertas REST en el grupo | Equiparar dos registros REST con dos incidencias o dos entregas por webhook |
| ¿Qué quedó pendiente? | Último intento, resultado por cuenta, errores, cobertura del listado y límites | Tratar una respuesta denegada o incompleta como un recuento de cero |

## Integración con el gestor

- [Admin.svelte](../apps/web/src/pages/Admin.svelte) ya dispone de navegación entre usuarios, catálogo, auditoría de acciones y conciliación. La nueva sección debe conservar esas vistas. El registro de auditoría de acciones tiene otra finalidad.
- El [modelo de permisos](../apps/api/src/auth/domain/auth-types.ts) incluye `tive:read` para monitoristas. Por sí solo ese permiso no restringe una consulta multicuenta a administradores. Comprobar autorización en el servidor, incluida la recuperación de resultados.
- La [orquestación de la CLI](../apps/api/src/verification/application/audit-accounts.ts) acota los detalles a cien por recurso y cuenta. La interfaz debe distinguir el inventario listado del subconjunto cuyos detalles se consultaron. Las consultas sucesivas pueden tardar minutos. Una cuenta lenta no debe ocultar los resultados ya recibidos.
- [La cobertura de fase 1](../apps/api/src/tive-api/domain/audit-coverage.ts) separa dispositivo y tramo. La nueva vista necesita correlacionar ambos niveles, respetar las etapas y comprobar los campos omitidos antes de afirmar que falta una regla. El [inventario](../apps/api/src/tive-api/domain/audit-inventory.ts) ya distingue falso, cero y valor desconocido.
- La comparación de alertas requiere datos efímeros de correlación que se eliminan al anonimizar el informe de fase 1. Procesarlos en el servidor antes de construir la respuesta de la web. Mantener los archivos privados de la CLI fuera de la aplicación.

## Casos sintéticos para revisión visual

1. Una cuenta con dos envíos activos y uno finalizado. Un activo tiene reglas en el tramo, el otro tiene las dos listas vacías. El finalizado tampoco tiene reglas. Solo un envío debe aparecer en la lista de activos sin asignación.
2. Una cuenta visible devuelve 403 de Tive. Debe conservarse su estado mientras otra cuenta termina correctamente.
3. Dos alertas de luz con identificadores y presets distintos coinciden en todos los campos de correlación. Una tercera llega en otro instante. Mostrar un grupo de dos. Si se repite una observación del mismo ID por otra fuente, el grupo sigue teniendo dos integrantes.
4. Un listado omite las asignaciones y el detalle devuelve una lista vacía. Mostrar qué se confirmó con el detalle. Si el detalle falla, conservar la incertidumbre.

Estos escenarios se inspiran en la auditoría del 15 de diciembre. Los informes reales permanecen en el servidor, fuera del repositorio.
