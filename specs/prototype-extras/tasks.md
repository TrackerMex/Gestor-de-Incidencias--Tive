---
feature: "prototype-extras"
status: draft
tags: [harness, spec]
---

# Tareas — [[prototype-extras]]

> Ejecutar tras la aprobación humana. Cada test nombra el R-id y cada entrega actualiza [[traceability]].

## R1 — Contar dispositivos del periodo

- [ ] (1) Rojo. Sembrar lecturas repetidas, incidencia sin lecturas, simulación, dispositivos fuera del rango y datos en ambos límites. Comprobar deduplicación, acceso público y tres ceros sin datos.
- [ ] (2) Verde. Extender el repositorio SQL y el DTO de Analítica con los tres conteos.
- [ ] (3) Refactor. Comparar el total con la suma de ambos grupos y proteger los indicadores de #15.

## R2 — Mostrar los tres KPIs

- [ ] (1) Rojo. Probar periodo con lecturas sin incidencias, cambio de rango con respuesta tardía, error y ancho de 360 px.
- [ ] (2) Verde. Añadir las tarjetas a la vista y enlazarlas a la respuesta vigente.
- [ ] (3) Refactor. Verificar teclado y estilo claro y oscuro contra Analitica.dc.html.

## R3 — Franja de la incidencia seleccionada

- [ ] (1) Rojo. Probar selección, cambio de detalle, selección vacía, simulación y reducción de movimiento.
- [ ] (2) Verde. Añadir la franja sobre los datos públicos del detalle y los tokens de severidad.
- [ ] (3) Refactor. Verificar contraste, ausencia de parpadeo y texto reconocible sin color.

## R4 — Seleccionar una llegada SSE

- [ ] (1) Rojo. Simular línea base, altas simultáneas, duplicados, cambio de fase y reconexión. Comprobar selección y foco.
- [ ] (2) Verde. Conectar la consola al consumidor de altas existente y actualizar la selección sin agregar historial.
- [ ] (3) Refactor. Separar la política visual del motor de avisos y comprobar que cambiar el filtro de voz no afecta a la selección.

## R5 — Proteger la interacción en curso

- [ ] (1) Rojo. Recibir altas mientras se edita, hay un diálogo, el filtro oculta la fila o una respuesta antigua alcanza a una selección manual. Probar también la conciliación y las rutas ajenas a Monitoreo.
- [ ] (2) Verde. Conservar selección y borradores y ofrecer resaltado o acceso voluntario según la vista.
- [ ] (3) Refactor. Comprobar foco, Escape, salida del editor y ausencia de navegación automática tardía.

## R6 — Elegir y recordar la voz

- [ ] (1) Rojo. Simular voces asíncronas, selección y recarga, retirada de una voz y almacenamiento no disponible.
- [ ] (2) Verde. Añadir el selector y usar la voz efectiva en el adaptador de síntesis.
- [ ] (3) Refactor. Verificar la prioridad de idioma, la degradación y que el modo de severidad conserva su propio valor.

## R7 — Probar voz sin interferir con avisos

- [ ] (1) Rojo. Probar clic, teclado, silencio, falta de voz y cola ocupada. Afirmar una frase fija sin pitido ni entrada en la bitácora.
- [ ] (2) Verde. Integrar la prueba manual con la exclusión del motor y mensajes breves.
- [ ] (3) Refactor. Comprobar que la prueba no modifica la activación automática ni solapa avisos en ningún orden.

## R8 — Generar sonidos por tipo

- [ ] (1) Rojo. Con Web Audio falso, comparar cadencias y tonos de las siete familias y el caso por defecto. Verificar que un cambio de etiqueta no altera la elección.
- [ ] (2) Verde. Asignar patrones breves a los tipos normalizados y liberar nodos al finalizar.
- [ ] (3) Refactor. Afirmar que la generación no pide archivos ni usa servicios externos.

## R9 — Conservar la política de avisos

- [ ] (1) Rojo. Simular cuatro modos, gesto pendiente, simulación, conciliación, reconexión, cola y error de Web Audio.
- [ ] (2) Verde. Pasar el tipo al adaptador dentro del ciclo de #13 y cancelar al silenciar.
- [ ] (3) Refactor. Repetir regresiones de audio, bitácora y Modo muro sin altavoces ni red.
