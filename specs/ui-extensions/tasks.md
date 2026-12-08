---
feature: "ui-extensions"
status: draft
tags: [harness, spec]
---

# Tareas — [[ui-extensions]]

> Después de la aprobación humana, cada test debe indicar su R-id. Actualizar [[traceability]] después de cada entrega.

## R1 — Acceso y composición del muro

- [ ] (1) Rojo. Abrir el enlace directo a 1920 × 1080 con y sin sesión. Afirmar que todos los paneles caben y que no hay acciones, consultas protegidas ni atajos de consola.
- [ ] (2) Verde. Montar el destino desde la cabecera de #16 y componer el muro de solo lectura.
- [ ] (3) Refactor. Reutilizar el tema, tipografía y estado del webhook y comprobar que la consola conserva sus controles.

## R2 — Reloj y fecha en México

- [ ] (1) Rojo. Fijar el reloj antes de medianoche de México con navegador en otra zona. Avanzar un segundo con SSE desconectado y verificar fecha, hora y ausencia de tráfico por el reloj.
- [ ] (2) Verde. Conectar el temporizador de presentación y el formato de México.
- [ ] (3) Refactor. Comprobar el retiro del temporizador al abandonar el muro.

## R3 — Cinco KPIs públicos

- [ ] (1) Rojo. Afirmar orden, valores y ceros de los cinco bloques. Cubrir antigüedad ausente, inicio del turno y condición cerrada sin resolución.
- [ ] (2) Verde. Enlazar los campos de #14 y presentar la duración y los estados vacíos.
- [ ] (3) Refactor. Validar que los filtros de consola o una sesión abierta no cambian el conjunto del muro.

## R4 — Mapa y críticas abiertas

- [ ] (1) Rojo. Sembrar críticas de ambos estados operativos, una incidencia resuelta, un segundo cursor, un caso de condición cerrada y ubicaciones ausentes. Afirmar pines por severidad, coordenadas exactas, atribución y lista sin nombres.
- [ ] (2) Verde. Proyectar lista pública y telemetría de #11 con severidad de #12 en mapa y lista.
- [ ] (3) Refactor. Compartir la proyección con Guardia y probar deduplicación y fallos de teselas.

## R5 — Cinta pública de últimos eventos

- [ ] (1) Rojo. Comprobar orden, límite de tres, duplicados, hora local, simulación y ausencia de datos de operativa incluso con sesión.
- [ ] (2) Verde. Proyectar un conjunto reciente de altas y fases públicas con las lecturas existentes.
- [ ] (3) Refactor. Cubrir empate de eventos, fase sin fecha y alta por respaldo, y comprobar que no se lee la bitácora de audio.

## R6 — Actualización en vivo y fallos por panel

- [ ] (1) Rojo. Entregar señales SSE durante una carga, desconectar y reconectar. Comprobar relectura sin navegación, datos previos marcados y un fallo aislado de ubicación.
- [ ] (2) Verde. Consumir las señales del controlador compartido y preservar la última respuesta válida por panel.
- [ ] (3) Refactor. Verificar una sola conexión SSE, ausencia de sondeo y descarte de respuestas tardías.

## R7 — Apertura autorizada del cierre guiado

- [ ] (1) Rojo. Abrir desde el detalle para ambos roles y desde Sin atender. Probar resolución ya realizada, sesión ausente y el disparador de teclado de #16.
- [ ] (2) Verde. Integrar el diálogo con los disparadores existentes de consola y detalle móvil.
- [ ] (3) Refactor. Verificar que las guardias y la ruta visible se conservan.

## R8 — Protocolo, resultado y notas obligatorias

- [ ] (1) Rojo. Cubrir pasos en orden, contador, aviso, protocolo ausente, las cuatro opciones, resultado inválido, notas blancas y checklist incompleto válido.
- [ ] (2) Verde. Presentar casillas, grupo de resultado y notas usando los campos existentes de #10.
- [ ] (3) Refactor. Verificar todos los estados de pasos enviados y la decisión aprobada sobre el valor inicial.

## R9 — Recibo local y errores de resolución

- [ ] (1) Rojo. Comprobar 200, 202, 400, 401, 403, 409, fallo de red y doble intento. Verificar que las notas se conservan cuando aplica y que no se declara sincronización sin confirmación.
- [ ] (2) Verde. Conectar el formulario al cliente de #10 con estado esperado e idempotencia y refrescar la vista tras el recibo.
- [ ] (3) Refactor. Verificar la misma clave al repetir un envío idéntico incierto, la edición aislada por operador y la ausencia de reenvío automático.

## R10 — Foco, Cancelar y Escape

- [ ] (1) Rojo. Verificar foco inicial, Tab y Mayús+Tab en ciclo, fondo inerte, Escape, restauración de foco y cesión al login.
- [ ] (2) Verde. Aplicar la semántica modal y gestionar la devolución de foco.
- [ ] (3) Refactor. Comprobar Cancelar sin POST y Escape durante un envío que ya salió.

## R11 — Tarjetas de Guardia y aviso de críticas

- [ ] (1) Rojo. Probar 360, 480 y 481 px, área de 44 × 44 de los controles y cambios de recuento por SSE. Afirmar Atender solo para el caso autorizado y detalle público.
- [ ] (2) Verde. Presentar aviso y tarjetas, reutilizando detalle y acción de atención existentes.
- [ ] (3) Refactor. Comprobar tamaños, ausencia de desborde y cambios de estado sin recarga.

## R12 — Navegación inferior de Guardia

- [ ] (1) Rojo. Recorrer las cuatro pestañas y verificar sus datos, filtros, navegación atrás y adelante y acceso al último control por encima de la barra.
- [ ] (2) Verde. Enlazar Alertas, Mapa, Histórico y Turno a sus vistas y contratos existentes.
- [ ] (3) Refactor. Validar el destino inicial aprobado para Histórico, área segura y navegación de ida y vuelta al detalle.

## R13 — Frontera pública y operativa en móvil

- [ ] (1) Rojo. Interceptar tráfico sin sesión, con monitorista y con admin. Afirmar acceso público, ausencia de datos privados sin sesión y guardia ante sesión expirada.
- [ ] (2) Verde. Reutilizar sesión, permisos y acciones ya montadas, incluidas las que estén disponibles en Histórico o detalle.
- [ ] (3) Refactor. Comprobar que las vistas públicas no hacen peticiones protegidas y que los datos operativos se retiran al perder sesión.

## R14 — Accesibilidad de las tres superficies

- [ ] (1) Rojo. Ejecutar axe en ambos temas y verificar foco visible, nombres, roles y teclado, incluido el modal a 360 px y la alternativa textual del mapa.
- [ ] (2) Verde. Corregir los problemas de semántica, contraste y foco de las vistas nuevas.
- [ ] (3) Refactor. Repetir axe sin violaciones serias ni críticas y comprobar que las actualizaciones no interrumpen el foco.

## R15 — Evidencia visual comparada

- [ ] (1) Rojo. Verificar el flujo Playwright para seis capturas deterministas con resolución, temática y fixture definidos.
- [ ] (2) Verde. Generar y versionar los PNG de ambos temas en la ruta del diseño con teselas locales.
- [ ] (3) Refactor. El reviewer compara cada captura con su tablero local y registra el resultado y las diferencias de contrato justificadas.

## R16 — Suite e2e y límite de implementación

- [ ] (1) Rojo. Ejecutar la suite e2e anterior y reproducir las regresiones de selectores o flujos que introduzca la nueva presentación.
- [ ] (2) Verde. Ajustar selectores a roles y nombres nuevos conservando las aserciones y cubrir los R-ids de #17.
- [ ] (3) Refactor. Ejecutar la suite completa y verificar que los cambios de implementación se limitan a apps/web y a contratos HTTP existentes.
