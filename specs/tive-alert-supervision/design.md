---
feature: "tive-alert-supervision"
status: approved
tags: [harness, spec]
---

# Diseño — [[tive-alert-supervision]]

Ver [[requirements]], [[../../docs/architecture|arquitectura]] y [[../tive-alert-presets/design|fase 1]].

## Decisiones técnicas

### Acceso y ejecución · R1–R5, R11

Integrar una quinta sección en Administración. Aplicar en cada operación la sesión vigente y los permisos existentes `audit:read` y `tive:read` exclusivos en conjunto del administrador. Las consultas al proveedor usan OAuth del servidor. Distinguir la pérdida de sesión local de un rechazo remoto de una cuenta.

La API interna ofrece listado, inicio manual de una ejecución y consulta de su estado bajo `/api/admin/tive-supervision`. Validar en servidor la selección contra las cuentas disponibles, mediante claves opacas de sesión. El inicio local usa POST del mismo origen. Reutilizar el puerto de lectura de #28 con la cabecera de cuenta adecuada. Mantener el cliente de #5 sin casos de uso propios.

Una ejecución activa por sesión con identificador opaco. Guardar solo en memoria los resultados para esa sesión, con caducidad de 15 minutos tras finalizar. Una ejecución ajena o caducada devuelve 404. El navegador consulta el progreso mientras la sección esté visible, sin lanzar nuevas lecturas remotas. Al salir, detener el sondeo y limpiar la vista. Al expirar la sesión o revocar el acceso, interrumpir el trabajo pendiente y descartar resultados. Ignorar respuestas de ejecuciones anteriores.

Procesar cuentas por separado con etapas de espera, inventario, cobertura, alertas y cierre. Informar inspeccionados sobre disponibles cuando el total sea conocido. Usar los límites de #28 por lectura, 50 filas por página, 100 páginas, 90 s por lectura paginada y 10 s por intento. Compartir el limitador de 100 solicitudes por minuto por cuenta y ruta entre auditorías. Respetar `Retry-After`. Limitar cada clase de detalle a 100 entidades por cuenta y ofrecer «Continuar» para el siguiente lote pendiente sin duplicar conteos. Priorizar envíos activos y sus dispositivos. Mientras falten lotes, mantener el resultado parcial. El reintento manual renueva solo la cuenta afectada.

Una respuesta completa de cero elementos es un resultado válido. Con datos útiles y algún fallo, indicar «Parcial» y el recurso afectado. Si no hubo lecturas útiles, indicar «Sin acceso» ante denegación total o «Error» ante otros fallos. Mostrar fecha de lectura y del último intento por separado en hora de México (`America/Mexico_City`). No reutilizar resultados anteriores como si pertenecieran a la nueva ejecución.

### Vista y criterios · R6–R10, R12

Sobre el selector, indicar que la consulta es de solo lectura. Debajo, mostrar el estado de cada cuenta y una sola cuenta en detalle. Ofrecer accesos a «Presets», «Dispositivos», «Envíos» y «Posibles duplicados». Los indicadores enlazan a las filas filtradas. En móvil, mostrar fichas con el mismo contenido y acciones. Usar los temas y componentes de #25, foco visible y una región de estado accesible.

Distinguir `BatteryPowerMin` de `LightChanges` y `SmartLight`. Evaluar cada etapa de origen, tránsito y destino por separado. Mostrar las condiciones declaradas sin inferir el umbral de luz ni su unidad. Si faltan asignaciones en el listado, consultar el detalle antes de concluir. Resolver cada referencia dentro de su cuenta. Conservar las reglas verificadas si quedan otras sin resolver.

| Estado | Evidencia por tipo, etapa y nivel |
|---|---|
| Verde · Regla identificada | Existe una regla asignada y aplicable a la etapa, sin desactivación explícita. |
| Rojo · Sin regla aplicable | Asignación explícitamente vacía o todas las referencias resueltas y ninguna regla aplicable, con datos completos. |
| Ámbar · Por verificar | Campo omitido, etapa incierta, referencia pendiente, restricción de lectura o datos contradictorios sin evidencia positiva suficiente. |
| Gris · Sin acceso | La cuenta o el recurso necesario rechazó el acceso. |

Clasificar primero los completados, luego los iniciados sin completar como activos y los explícitamente no iniciados ni completados como próximos. Un estado ausente o contradictorio queda indeterminado. Distinguir estado del envío y etapa del tramo. Si se desconoce qué tramo corresponde al dispositivo, mantener la evaluación conjunta pendiente. Para cada combinación verificable de dispositivo, tramo, tipo y etapa mostrar ambas vías y destacar una falta conjunta solo con dos ausencias confirmadas. Solo se priorizan faltas confirmadas en la etapa actual de un tramo vigente de un envío activo. Si no puede determinarse la etapa actual, mostrar «Por verificar». Los históricos quedan fuera de la alerta prioritaria. Cada entidad cuenta una vez por tipo y etapa en su propio nivel.

Fijar el fin de la ventana REST al inicio de la ejecución en UTC. Contar por fuente y unificar repeticiones del mismo ID de alerta dentro de la cuenta antes de comparar. Usar el instante de `details[].dateTime` con motivo `Created`, sin redondear. Excluir del agrupamiento datos contradictorios o incompletos. Agrupar por la clave de R9 y exigir dos IDs de alerta y dos IDs de preset distintos. Un grupo de tres alertas se presenta una vez. Mostrar el alcance parcial y separar estos indicios de la recepción por webhook.

### Privacidad · R3, R11

La respuesta administrativa incluye nombres de cuenta y preset, referencias operativas de envío y dispositivo necesarias para localizarlos, campos de configuración de R6 y evidencia de R4–R10. Usar alias para identificadores internos. Excluir contactos, ubicaciones, textos de incidencias, cuerpos HTTP, credenciales y tokens de Tive. Respuestas privadas con `no-store`, sin persistencia del navegador ni datos de cuenta en la URL. Registrar solo códigos de error y métricas agregadas.

## Archivos afectados

- `apps/api/src/tive-supervision/` para clasificación pura en dominio, ejecución y proyección en aplicación, rutas Hono y memoria temporal en infraestructura.
- `apps/api/src/tive-api/` para reutilizar las lecturas de #28 y admitir una ventana fija sin cambiar la CLI. Composición en `app.ts` y `main.ts`.
- `apps/web/src/pages/Admin.svelte`, `components/` y `lib/` para la sección, vistas, tipado y consultas. Pruebas en `apps/web/tests/` y junto a cada módulo.
- `docs/tive/` para documentar estados, alcance y procedimientos de reintento.

## Alternativas descartadas

- Leer informes privados de la CLI perdería la relación operativa con los envíos y mezclaría ejecuciones.
- Consultar periódicamente todas las cuentas ampliaría el alcance elegido y consumiría cuota sin intervención del administrador.
