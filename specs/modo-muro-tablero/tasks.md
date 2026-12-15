---
feature: "modo-muro-tablero"
status: draft        # draft | approved
tags: [harness, spec]
---

# Tareas — [[modo-muro-tablero]]

> Disciplina TDD. Cada tarea corresponde a un requisito de [[requirements]] y
> tiene siempre los mismos 3 sub-items, en este orden.

## R1 — Orden por hora en ambos listados

- [ ] (1) Escribir test que falla para R1
- [ ] (2) Implementación mínima que lo pasa
- [ ] (3) Refactor con tests verdes

## R2 — Persistencia de muestras de #4 y reintentos

- [ ] (1) Escribir test que falla para R2
- [ ] (2) Implementación mínima que lo pasa
- [ ] (3) Refactor con tests verdes

## R3 — Alta y cierre por SSE sin duplicados

- [ ] (1) Escribir test que falla para R3
- [ ] (2) Implementación mínima que lo pasa
- [ ] (3) Refactor con tests verdes

## R4 — Combinación de filtros y límites de fecha

- [ ] (1) Escribir test que falla para R4
- [ ] (2) Implementación mínima que lo pasa
- [ ] (3) Refactor con tests verdes

## R5 — Cambio de filtro sin perder los demás

- [ ] (1) Escribir test que falla para R5
- [ ] (2) Implementación mínima que lo pasa
- [ ] (3) Refactor con tests verdes

## R6 — Giro selectivo y duración

- [ ] (1) Escribir test que falla para R6
- [ ] (2) Implementación mínima que lo pasa
- [ ] (3) Refactor con tests verdes

## R7 — Movimiento reducido

- [ ] (1) Escribir test que falla para R7
- [ ] (2) Implementación mínima que lo pasa
- [ ] (3) Refactor con tests verdes

## R8 — Desconexión y recuperación

- [ ] (1) Escribir test que falla para R8
- [ ] (2) Implementación mínima que lo pasa
- [ ] (3) Refactor con tests verdes

## R9 — KPIs sin regresión

- [ ] (1) Escribir test que falla para R9
- [ ] (2) Implementación mínima que lo pasa
- [ ] (3) Refactor con tests verdes

## R10 — Diez filas por lista a 1920×1080

- [ ] (1) Escribir test que falla para R10
- [ ] (2) Implementación mínima que lo pasa
- [ ] (3) Refactor con tests verdes

## R11 — Anchos de 360 a 1920 px

- [ ] (1) Escribir test que falla para R11
- [ ] (2) Implementación mínima que lo pasa
- [ ] (3) Refactor con tests verdes

## R12 — Horas de México

- [ ] (1) Escribir test que falla para R12
- [ ] (2) Implementación mínima que lo pasa
- [ ] (3) Refactor con tests verdes

## R13 — Severidad y plazo de ambos tipos

- [ ] (1) Escribir test que falla para R13
- [ ] (2) Implementación mínima que lo pasa
- [ ] (3) Refactor con tests verdes

## R14 — Campos permitidos en respuesta pública y pantalla

- [ ] (1) Escribir test que falla para R14
- [ ] (2) Implementación mínima que lo pasa
- [ ] (3) Refactor con tests verdes

## R15 — Estado vacío por lista

- [ ] (1) Escribir test que falla para R15
- [ ] (2) Implementación mínima que lo pasa
- [ ] (3) Refactor con tests verdes

## R16 — Teclado y foco visible

- [ ] (1) Escribir test que falla para R16
- [ ] (2) Implementación mínima que lo pasa
- [ ] (3) Refactor con tests verdes

## R17 — Anuncio único por fila

- [ ] (1) Escribir test que falla para R17
- [ ] (2) Implementación mínima que lo pasa
- [ ] (3) Refactor con tests verdes

## R18 — Fechas de tramo y ventana de recuperación

- [ ] (1) Escribir una prueba roja para R18 y simular activos y completados sin checkpoint, ambos sentidos, ETA, fechas inválidas y futuras. Comprobar que la ronda de #7 conserva su comportamiento.
- [ ] (2) Implementar el comportamiento mínimo con Tive simulado en pruebas.
- [ ] (3) Refactorizar con las pruebas en verde y actualizar la trazabilidad.

## R19 — Identidad y reintentos concurrentes

- [ ] (1) Escribir una prueba roja para R19 y probar en PostgreSQL webhook primero, REST primero, reintentos simultáneos, cierre adelantado, dos cuentas y dos llegadas del mismo viaje en tramos distintos.
- [ ] (2) Implementar el comportamiento mínimo con Tive simulado en pruebas.
- [ ] (3) Refactorizar con las pruebas en verde y actualizar la trazabilidad.

## R20 — Asociación ambigua

- [ ] (1) Escribir una prueba roja para R20 y probar datos incompletos, marcas de tiempo similares, empates, cambios de orden y reintento con un tramo confirmado.
- [ ] (2) Implementar el comportamiento mínimo con Tive simulado en pruebas.
- [ ] (3) Refactorizar con las pruebas en verde y actualizar la trazabilidad.

## R21 — Movimiento sin alerta

- [ ] (1) Escribir una prueba roja para R21 y filtrar una salida recuperada sin incidencia, audio ni cambios de KPIs y completar la misma fila con un webhook tardío.
- [ ] (2) Implementar el comportamiento mínimo con Tive simulado en pruebas.
- [ ] (3) Refactorizar con las pruebas en verde y actualizar la trazabilidad.

## R22 — Actualización después de confirmar

- [ ] (1) Escribir una prueba roja para R22 y probar con SSE simulado dos pantallas, una transacción revertida y dos rondas iguales. Verificar filtros, foco, anuncios y número de consultas a Tive.
- [ ] (2) Implementar el comportamiento mínimo con Tive simulado en pruebas.
- [ ] (3) Refactorizar con las pruebas en verde y actualizar la trazabilidad.

## R23 — Recuperación tras fallos

- [ ] (1) Escribir una prueba roja para R23 y simular con reloj controlado conciliación desactivada, error parcial, 429, webhook durante la caída y recuperación sin saltar el intervalo pendiente.
- [ ] (2) Implementar el comportamiento mínimo con Tive simulado en pruebas.
- [ ] (3) Refactorizar con las pruebas en verde y actualizar la trazabilidad.
