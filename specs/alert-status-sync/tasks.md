---
feature: "alert-status-sync"
status: draft
tags: [harness, spec]
---

# Tareas — [[alert-status-sync]]

> Ejecutar tras el gate humano. Cada test empieza con su R-id. Actualizar [[traceability]] tras el commit correspondiente.

## R1 — Frontera de sesión y permisos

- [ ] (1) Test rojo con sesión ausente, inválida y expirada, permiso denegado, auth deshabilitada y ambos roles autorizados. Verificar que los rechazos no mutan ni llaman a Tive y que la lectura pública sigue disponible. Comprobar que carece de observaciones, notas, autores y estados de sincronización, incluso cuando la sesión caduca.
- [ ] (2) Cablear el contexto y las guardias de #9 en las rutas operativas.
- [ ] (3) Refactorizar la composición y verificar la separación de rutas públicas y operativas.

## R2 — Atender

- [ ] (1) Test rojo que aplica Atender a una incidencia abierta, incluida una con `closed_at` ya registrado. Esperar `in_progress`, objetivo `1`, autor y `closed_at` intacto.
- [ ] (2) Añadir la transición humana al caso de uso de incidencias.
- [ ] (3) Refactorizar las precondiciones y volver a ejecutar la cobertura de #6.

## R3 — Resolución guiada

- [ ] (1) Test rojo de formulario y servidor para los cuatro resultados, resultado desconocido y notas ausentes o en blanco. Confirmar una resolución válida desde `in_progress` y otra desde `open`, objetivo `2` y fecha humana independiente de `closed_at`. Verificar que la resolución directa no crea un evento de atención ni un trabajo con objetivo `1`.
- [ ] (2) Incorporar los campos obligatorios y persistir la resolución válida. Admitir la transición directa con la misma validación y persistencia.
- [ ] (3) Refactorizar validación y mensajes con las pruebas en verde.

## R4 — Commit local y acuse asíncrono

- [ ] (1) Test rojo de integración con un PUT que aún no responde y un fallo inducido en cada escritura local. Con destino válido, el éxito responde `202` con pendiente. Sin destino ejecutable responde `200` con la acción confirmada y el estado de R8. El fallo revierte todos los efectos.
- [ ] (2) Guardar transición, evento, auditoría y recibo mediante una transacción. Incluir el outbox solo cuando exista destino válido.
- [ ] (3) Refactorizar el límite transaccional y verificar que no incluye la llamada remota.

## R5 — Observaciones locales

- [ ] (1) Test rojo para texto válido o en blanco. Verificar autor, hora, nota guardada, auditoría y cero cambios en estado o llamadas a Tive.
- [ ] (2) Añadir el comando y la persistencia de observación.
- [ ] (3) Refactorizar el mapeo del evento y probar de nuevo el rollback.

## R6 — Idempotencia y concurrencia humana

- [ ] (1) Test rojo con dos sesiones concurrentes, mismo reenvío antes y después de reiniciar, misma clave y otro contenido, y dos observaciones distintas.
- [ ] (2) Cablear la clave persistente, huella, bloqueo de fila y comprobación del estado esperado.
- [ ] (3) Refactorizar la lectura del recibo y repetir pruebas sobre PostgreSQL real.

## R7 — Auditoría y actor

- [ ] (1) Test rojo para comparar evento y auditoría de cada acción, incluida la reprogramación. Verificar mismo actor, incidencia y hora, ausencia de notas o secretos en auditoría y cero duplicados tras reenvío.
- [ ] (2) Escribir en las tablas existentes con el actor validado y una misma transacción.
- [ ] (3) Refactorizar la proyección de auditoría sin exponer los textos de operación.

## R8 — Destino remoto faltante o ambiguo

- [ ] (1) Test rojo con cada ID ausente y un vínculo sin confirmar. Verificar que la transición, el evento, la auditoría y el recibo se confirman localmente, que se devuelve `not_applicable` o `blocked` con el motivo correspondiente y que no se genera un PUT. Comprobar que se puede añadir una observación en ambos casos.
- [ ] (2) Resolver el destino mediante el adaptador de vínculo y persistir el resultado de sincronización junto con la transición local.
- [ ] (3) Refactorizar selección y validación sin inferir IDs a partir de otros campos.

## R9 — PUT mediante el cliente compartido

- [ ] (1) Test rojo con un puerto falso de #5. Comprobar que Atender y Resolver entregan el destino exacto y objetivos `1` y `2`, y que el éxito actualiza a `synced`.
- [ ] (2) Inyectar el cliente compartido y ejecutar los trabajos confirmados.
- [ ] (3) Refactorizar el mapeo sin introducir un segundo cliente, token o limitador.

## R10 — Reintentos durables

- [ ] (1) Test rojo con reloj falso para red, timeout, `429`, `5xx`, fallo definitivo y agotamiento. Comprobar fechas, contador, límites y estado local estable.
- [ ] (2) Aplicar la política de clasificación y programación persistente.
- [ ] (3) Refactorizar códigos saneados y verificar los límites de reintento del consumidor.

## R11 — Reinicio y objetivo vigente

- [ ] (1) Test rojo con dos consumidores, ejecución interrumpida, confirmación incierta y dos objetivos sucesivos. Afirmar exclusión por destino, recuperación de trabajo y ausencia de nuevos intentos del objetivo obsoleto.
- [ ] (2) Incorporar reclamación recuperable y comprobación del objetivo vigente antes y después de ejecutar.
- [ ] (3) Refactorizar recuperación y cierre del consumidor. Repetir la prueba de reinicio y confirmación tardía.

## R12 — Estado local y remoto en pantalla

- [ ] (1) Test rojo de navegador con PUT en espera, reintento, éxito, fallo, sincronización no aplicable y bloqueo por vínculo. Verificar que el detalle de sincronización exige sesión. Verificar que el estado local cambia tras el commit, que SSE refresca la proyección y que el motivo está saneado.
- [ ] (2) Exponer el detalle operativo y conectar la proyección con el canal de #11.
- [ ] (3) Refactorizar los estados de vista y conservar la lectura pública de #11.

## R13 — Checklist dependiente de #12

- [ ] (1) Test rojo con catálogo simulado, pasos en orden, referencia vigente y catálogo ausente. Resolver con un checklist incompleto y verificar que se guarda la referencia del protocolo y el estado de cada paso, incluidos los no marcados.
- [ ] (2) Consumir los pasos guardados por #12, mostrar el checklist y persistir su estado en el evento de resolución.
- [ ] (3) Refactorizar la integración y verificar que la ausencia del catálogo no introduce pasos inventados.

## R14 — Integración del cierre guiado en la SPA

- [ ] (1) Test rojo de Playwright para atender, abrir el diálogo, enviar una resolución, conservar las notas ante `409` y mostrar autor y fechas en hora de México con navegador en otra zona.
- [ ] (2) Montar las acciones y el diálogo sobre el detalle de #11 y reutilizar sus guardias y formateador horario.
- [ ] (3) Refactorizar los estados del formulario y probar sesión vencida, permiso denegado y vuelta a la vista de lectura.

## R15 — Migración de recibos y outbox

- [ ] (1) Test rojo de integración al migrar desde #2 y #9 con incidencias, eventos y auditoría sembrados. Verificar claves e índices, integridad de datos y reejecución.
- [ ] (2) Generar y aplicar la migración versionada de #10.
- [ ] (3) Refactorizar las pruebas de migración y ejecutar el harness completo.

## R16 — Reprogramación administrativa de un fallo definitivo

- [ ] (1) Test rojo con admin y monitorista, fallo vigente y obsoleto, operación aún pendiente o bloqueada, vínculo sin corregir, dos administradores concurrentes y reenvío con la misma clave. Afirmar que solo un comando válido crea un nuevo trabajo y que persisten auditoría, evento y fallo anterior sin cambiar el cierre humano.
- [ ] (2) Añadir el comando protegido y el control separado en la vista operativa. Encolar el mismo objetivo vigente con su propia identidad y conservar el historial.
- [ ] (3) Refactorizar la autorización, el control de concurrencia y la presentación de «Pendiente de sincronizar».
