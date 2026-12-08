---
feature: "audit-and-tive-live"
status: draft
tags: [harness, spec]
---

# Tareas — [[audit-and-tive-live]]

> Ejecutar tras la aprobación humana. Cada test nombra el R-id y cada entrega actualiza [[traceability]].

## R1 — Permiso exclusivo para Auditoría

- [ ] (1) Rojo. Probar 401 con cookie ausente, inválida y vencida, 403 con rol monitorista o admin degradado, 503 ante fallo de auth y 200 para admin. Afirmar que el lector no se invoca en rechazos.
- [ ] (2) Verde. Montar la ruta con las guardias y registrar audit:read en la matriz de #9.
- [ ] (3) Refactor. Verificar la frontera de permisos con el módulo de usuarios y las demás acciones de Administración.

## R2 — Búsqueda literal antes de paginar

- [ ] (1) Rojo. Sembrar acciones de distintos módulos y buscar por correo, acción, etiqueta e incidencia. Cubrir texto mixto, espacios, caracteres de comodín, detalle no buscable y objetivo que no es incidencia.
- [ ] (2) Verde. Filtrar la lectura con parámetros en SQL y la clasificación explícita de objetivos.
- [ ] (3) Refactor. Comprobar que la búsqueda no confirma la presencia de texto protegido ni busca en JSON libre.

## R3 — Cursor estable en auditoría

- [ ] (1) Rojo. Probar filas empatadas, instantes con fracciones distintas, IDs grandes, nuevo registro entre páginas, cursor malformado o de otro filtro y límites. Verificar sin saltos ni duplicados.
- [ ] (2) Verde. Añadir el índice y la lectura paginada por el par de orden exacto.
- [ ] (3) Refactor. Repetir sobre registros históricos y comprobar el final de página y los errores de base.

## R4 — Proyección segura de la auditoría

- [ ] (1) Rojo. Sembrar filas representativas de #7, #9, #10, #12 y #14, una acción desconocida y marcadores de secreto en campos crudos y anidados. Verificar DTO y logs.
- [ ] (2) Verde. Mapear acciones y campos permitidos por tipo, manteniendo intacta la escritura.
- [ ] (3) Refactor. Comprobar que tampoco hay filtraciones en errores, búsquedas o renderizado.

## R5 — Sección Auditoría en Administración

- [ ] (1) Rojo. Abrir como admin, buscar, paginar, volver y simular vacío, error y respuesta tardía. Probar cruce de fecha UTC/México y acceso directo sin permiso.
- [ ] (2) Verde. Integrar la tabla y el buscador con el tema y navegación de #16.
- [ ] (3) Refactor. Verificar teclado, foco, retiro de datos protegidos y regresiones de Administración.

## R6 — Permiso y entrada de la consulta a Tive

- [ ] (1) Rojo. Cubrir monitorista, admin, sesión caducada o rol insuficiente, UUID inválido e incidencia ausente. Verificar que se rechazan parámetros adicionales del navegador y no se llama a Tive en rechazos.
- [ ] (2) Verde. Montar el endpoint de incidencias con requireAuth, tive:read y validación del UUID.
- [ ] (3) Refactor. Verificar no-store y el uso exclusivo de la ruta local desde el cliente web.

## R7 — Identidad del envío y la alerta

- [ ] (1) Rojo. Probar vínculo completo, envío ausente, solo envío, contradicción de cuenta y alerta sin equivalencia. Verificar los IDs usados por el cliente de #5.
- [ ] (2) Verde. Extraer o reutilizar la resolución de identidad con la política de #2/#7/#10 y un adaptador.
- [ ] (3) Refactor. Repetir regresiones de #10 y verificar que no se prueban IDs parecidos o de otros dispositivos.

## R8 — Lectura y proyección remotas

- [ ] (1) Rojo. Simular alerta exacta en página posterior, ID de otro envío, lista agotada, lectura interrumpida, condiciones Created/Latest/Closed y ausencia de dato operativo. Verificar la hora y las unidades del envío.
- [ ] (2) Verde. Consultar las dos lecturas del cliente compartido y componer la proyección segura.
- [ ] (3) Refactor. Afirmar que el estado local o un cierre de sensor no se usa como resolución remota y que no sale ningún PUT.

## R9 — Solo lectura y caché privada

- [ ] (1) Rojo. Tomar el estado de tablas operativas y audit_log antes y después de ambos endpoints en éxito y error. Afirmar no-store y ausencia de nuevas filas, outbox o disparos.
- [ ] (2) Verde. Cablear únicamente puertos de lectura, limitación en memoria y proyección efímera.
- [ ] (3) Refactor. Comprobar ausencia de persistencia de payload o datos protegidos en la SPA.

## R10 — Plazo y frecuencia del cliente compartido

- [ ] (1) Rojo. Con reloj fake, probar cupo por actor, simultaneidad, cancelación durante espera, paginación y red y límite compartido con #7/#10. Afirmar Retry-After y que una consulta vencida no inicia otra página.
- [ ] (2) Verde. Añadir el control interactivo y el plazo total cancelable sobre el cliente y el limitador de #5. Documentar la variable.
- [ ] (3) Refactor. Verificar que token y límites siguen compartidos y que las llamadas de #7/#10 conservan su política.

## R11 — Errores y respuesta parcial de Tive

- [ ] (1) Rojo. Inyectar falta de credenciales, 401/403 remoto, 429, plazo, red, JSON inválido y un éxito parcial. Afirmar códigos, espera, mensajes saneados y preservación de sesión local.
- [ ] (2) Verde. Traducir errores tipados y componer resultados parciales sin exponer la respuesta del proveedor.
- [ ] (3) Refactor. Verificar que auditoría, vista pública y resolución local siguen disponibles con Tive fuera de servicio.

## R12 — Botón Consultar en Tive

- [ ] (1) Rojo. Probar activación explícita, estado de carga, bloqueo de segundo clic, ausencia de consultas por SSE, datos parciales, límite y cambio de incidencia o sesión durante la respuesta.
- [ ] (2) Verde. Añadir el control al detalle de #16 y mostrar hora de México, condición, resultado remoto y estado de sincronización por separado.
- [ ] (3) Refactor. Verificar foco, mensajes accesibles y ausencia de reintentos automáticos o de datos visibles tras cerrar sesión.

## R13 — Arquitectura, evidencias visuales y regresiones

- [ ] (1) Rojo. Ejecutar pruebas de capas y flujos existentes. Añadir verificación Playwright de ambas superficies en el tema heredado y probar sin red externa.
- [ ] (2) Verde. Completar pruebas de R1 a R12 y guardar evidencia comparada con los tableros locales usando datos ficticios.
- [ ] (3) Refactor. Ejecutar el harness y documentar la comparación visual y los resultados de accesibilidad en la revisión.
