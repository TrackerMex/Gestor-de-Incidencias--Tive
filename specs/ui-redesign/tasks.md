---
feature: "ui-redesign"
status: draft
tags: [harness, spec]
---

# Tareas — [[ui-redesign]]

> Ejecutar tras la aprobación humana. Cada test nombra el R-id y cada entrega actualiza [[traceability]].

## R1 — Sistema visual y copy

- [ ] (1) Rojo. Comparar cabeceras, bordes, superficies, estados y textos de las vistas actuales con los tokens y criterios de R1.
- [ ] (2) Verde. Aplicar tokens y componentes comunes. Usar texto operativo y agrupaciones según la tarea.
- [ ] (3) Refactor. Revisar los temas juntos y retirar estilos o mensajes duplicados.

## R2 — Inventario y guardias

- [ ] (1) Rojo. Registrar por vista campos, acciones y estados para visitante, monitorista y admin. Probar Omnisource en modo solo lectura con fixtures.
- [ ] (2) Verde. Conservar las proyecciones, rutas y permisos en la nueva composición.
- [ ] (3) Refactor. Comparar valores y recorridos contra la evidencia anterior, incluidos datos protegidos y horas de México.

## R3 — Monitoreo, detalle y cierre

- [ ] (1) Rojo. Probar cola, alta SSE con y sin edición, detalle, mapa, bitácoras, avisos, consulta y cierre guiado.
- [ ] (2) Verde. Componer situación, cola, franja, detalle y contexto con la jerarquía acordada.
- [ ] (3) Refactor. Verificar que filtros, foco, borrador y atajos sobreviven a los cambios de selección.

## R4 — Histórico

- [ ] (1) Rojo. Probar cada filtro, búsquedas, paginación, exportación, detalle y equivalencia de tabla y tarjeta.
- [ ] (2) Verde. Reorganizar filtros y resultados en una lista o tabla según espacio.
- [ ] (3) Refactor. Verificar todos los datos de una fila con texto largo y acceso por teclado.

## R5 — Analítica

- [ ] (1) Rojo. Probar cambios de periodo, siete KPIs, caso de solo lecturas, respuestas tardías, gráficas y rankings.
- [ ] (2) Verde. Aplicar la jerarquía de Analítica sobre los datos y controles existentes.
- [ ] (3) Refactor. Comparar las tablas y gráficas con los valores de los fixtures y verificar las unidades.

## R6 — Administración

- [ ] (1) Rojo. Probar acceso por rol y ruta, las cuatro secciones, los campos de fila y sus estados de carga y error.
- [ ] (2) Verde. Alinear navegación y encabezados, adaptar tablas y conservar las acciones existentes.
- [ ] (3) Refactor. Verificar búsqueda/cursor, guardado/cancelación, conciliación y campos completos en móvil.

## R7 — Login y diálogo de sesión

- [ ] (1) Rojo. Probar estado normal, inválido, expirado y enviando, con teclado y viewport de altura reducida.
- [ ] (2) Verde. Ordenar formulario, mensajes y retorno público dentro del sistema visual.
- [ ] (3) Refactor. Verificar foco, mensajes asociados y regreso al destino existente.

## R8 — Modo muro

- [ ] (1) Rojo. Probar los cinco KPIs, reloj, mapa, críticas y cinta por SSE. Comprobar la primera vista a 1920 × 1080.
- [ ] (2) Verde. Componer el muro público y adaptar sus regiones a anchos menores.
- [ ] (3) Refactor. Comprobar datos desactualizados, lista/cinta extensas, leyenda y atribución.

## R9 — Guardia móvil

- [ ] (1) Rojo. Probar sus cuatro pestañas, el aviso, el fondo de lista, acceso al detalle y volver, con y sin sesión.
- [ ] (2) Verde. Integrar tarjetas y navegación inferior con espacio seguro.
- [ ] (3) Refactor. Verificar acciones táctiles y el acceso al resto del tablero sin mover los filtros.

## R10 — Reflujo y anchos

- [ ] (1) Rojo. Medir overflow, bordes y recortes con textos largos en los seis anchos y a ambos lados de los puntos de corte.
- [ ] (2) Verde. Ajustar retícula, formato de filas, foco y área táctil sin ocultar campos.
- [ ] (3) Refactor. Repetir en ambos temas y con barras fijas, formularios y diálogos abiertos.

## R11 — Accesibilidad AA

- [ ] (1) Rojo. Medir contraste y reflujo y recorrer con teclado. Ejecutar axe en los estados capturados.
- [ ] (2) Verde. Corregir pares de color, foco, semántica, nombre y orden de controles.
- [ ] (3) Refactor. Repetir con lector de pantalla y verificar que los estados se distinguen también por texto.

## R12 — Movimiento y estabilidad

- [ ] (1) Rojo. Simular alta, reconexión y reducción de movimiento. Medir CLS a 390 y 1440.
- [ ] (2) Verde. Limitar transiciones y reservar tamaños de regiones en carga y actualización.
- [ ] (3) Refactor. Comprobar que la vista conserva el foco y los datos con movimiento reducido.

## R13 — Capturas y regresión

- [ ] (1) Rojo. Preparar matriz por ruta, ancho, tema y estado y ejecutar la suite e2e de base.
- [ ] (2) Verde. Guardar capturas deterministas y actualizar solo los selectores de los e2e existentes que lo necesiten.
- [ ] (3) Refactor. Obtener revisión de capturas y confirmar que los escenarios y aserciones mantienen su cobertura.
