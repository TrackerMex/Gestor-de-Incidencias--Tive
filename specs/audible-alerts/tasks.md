---
feature: "audible-alerts"
status: draft
tags: [harness, spec]
---

# Tareas — [[audible-alerts]]

> Ejecutar tras la aprobación humana. Cada test empieza con su R-id. Actualizar [[traceability]] conforme al harness.

## R1 — Avisos en el tablero público

- [ ] (1) Test rojo de tablero sin sesión con selector y bitácora visibles. Un cliente Tive falso falla si se invoca para un aviso.
- [ ] (2) Montar los controles y conectar la lectura pública al controlador SSE de #11.
- [ ] (3) Refactorizar el montaje y volver a verificar el acceso anónimo y la ausencia de mutaciones.

## R2 — Registrar solo nuevas incidencias

- [ ] (1) Test rojo de integración con altas confirmadas, rollback, reenvío, corrección tardía, cambio de estado, cierre primero y dos transacciones concurrentes con distinto orden de inicio y confirmación. Medir la espera y latencia de escritura en una ráfaga simulada de altas por webhook y conciliación, con y sin el trigger.
- [ ] (2) Añadir la migración y la consulta incremental del registro de altas.
- [ ] (3) Refactorizar el cursor y comprobar que las invalidaciones de telemetría no crean altas.

## R3 — Línea base, páginas y reconexión

- [ ] (1) Test rojo con histórico inicial, páginas sucesivas, invalidaciones concurrentes, respuesta duplicada, error y reconexión. Comprobar la política aprobada para altas no vistas durante el corte.
- [ ] (2) Gestionar cursor, línea base, lectura pendiente y estado procesado por UUID.
- [ ] (3) Refactorizar el consumidor y repetir las pruebas con cambios de filtro y ruta.

## R4 — Contenido del anuncio

- [ ] (1) Test rojo para sonido y texto emitido con severidad, tipo y dispositivo, valor por defecto de #12, tipo ausente y resolución del catálogo indisponible.
- [ ] (2) Consultar el catálogo resuelto y construir el texto accesible y la locución.
- [ ] (3) Refactorizar la composición y probar que un campo de severidad en el payload no cambia el valor devuelto por el catálogo de #12.

## R5 — Selector y persistencia

- [ ] (1) Test rojo de la matriz de cuatro modos, recarga, valor inválido y fallo de almacenamiento. Cubrir el valor inicial aprobado.
- [ ] (2) Cablear las etiquetas de la maqueta y el almacenamiento local de la preferencia.
- [ ] (3) Refactorizar el mapeo y verificar que persistir el modo no habilita autoplay.

## R6 — Cancelación y cambio de modo

- [ ] (1) Test rojo que silencia durante sonido y voz, comprueba cancelación y vaciado de cola y vuelve a habilitar con una llegada posterior.
- [ ] (2) Cancelar el turno activo y reevaluar elegibilidad al iniciar cada aviso.
- [ ] (3) Refactorizar la transición de modos con un callback tardío y tablero aún operativo.

## R7 — Activación explícita de audio

- [ ] (1) Test rojo antes de todo gesto, con preferencia guardada, activación por teclado y denegación simulada. Verificar ausencia de reproducción previa o anuncio de prueba.
- [ ] (2) Activar el contexto dentro del gesto y presentar el estado recuperable ante bloqueo.
- [ ] (3) Refactorizar la integración y comprobar la nueva activación tras recargar.

## R8 — Cola y recuperación de ciclo

- [ ] (1) Test rojo con ráfaga de altas, eventos controlados de fin y error y un turno sin callback que agota 20 s. Verificar ausencia de solapamiento.
- [ ] (2) Añadir cola FIFO, turno exclusivo y temporizador de seguridad.
- [ ] (3) Refactorizar la limpieza de eventos y probar cancelación de un turno atrasado.

## R9 — Selección de voz y degradación

- [ ] (1) Test rojo con candidatas `es-MX`, sin voz, sin API, y `voiceschanged` tras una primera lectura vacía. Cubrir la regla aprobada para otra variante de español.
- [ ] (2) Implementar selección de voz y modalidad visual o de sonido cuando la voz no esté disponible.
- [ ] (3) Refactorizar el adaptador y comprobar que descubrir una voz no reemite avisos previos.

## R10 — Aviso visual y recuperación

- [ ] (1) Test rojo de navegador con aviso enlazable, filtros vigentes, fallo del feed y fallo de audio. Comprobar que no se muestran campos operativos privados.
- [ ] (2) Presentar el aviso, el canal degradado y el enlace público de detalle.
- [ ] (3) Refactorizar la vista y repetir junto con la actualización normal de #11.

## R11 — Bitácora de avisos emitidos

- [ ] (1) Test rojo para inicio de ambos canales, solo un canal, cancelación, fallo antes de iniciar, aviso silenciado y hora local que cae en el día anterior a UTC. Cubrir conservación y recarga según la decisión aprobada.
- [ ] (2) Crear una entrada por aviso iniciado y actualizar resultado por canal.
- [ ] (3) Refactorizar la presentación y verificar que restaurar entradas no repite audio.

## R12 — Ejecución determinista

- [ ] (1) Test rojo de integración en el harness con síntesis y sonido falsos, reloj controlado y red externa deshabilitada.
- [ ] (2) Conectar dobles de prueba y suites del workspace, incluida la prueba de navegador de #11.
- [ ] (3) Repetir la suite sin voces ni dispositivo de audio del sistema y ejecutar el harness completo en la fase de implementación.

## R13 — Simulaciones con clasificación compartida

- [ ] (1) Test rojo con una simulación confirmada y una clasificación indeterminada según el contrato común de #13, #14 y #15, aplicando la política aprobada.
- [ ] (2) Clasificar antes de admitir audio y distinguir el tratamiento acordado sin inventar una marca del proveedor.
- [ ] (3) Refactorizar el filtro con tests verdes y verificar el cursor ante reconexión.

## R14 — Altas recuperadas e historial sin audio

- [ ] (1) Test rojo con alta recuperada por #7, alta por webhook completada más tarde por #7, recuperación durante un corte de SSE y reenvío del mismo cursor. Verificar la política aprobada y que la entrada informativa quede separada de los avisos emitidos.
- [ ] (2) Proyectar procedencia de creación y añadir la entrada local sin audio cuando corresponda.
- [ ] (3) Refactorizar la deduplicación del aviso y de la bitácora y verificar la hora de México.
