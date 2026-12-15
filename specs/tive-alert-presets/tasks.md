---
feature: "tive-alert-presets"
status: approved        # draft | approved
tags: [harness, spec]
---

# Tareas — [[tive-alert-presets]]

> Disciplina TDD. Cada tarea corresponde a un requisito de [[requirements]] y
> tiene siempre los mismos 3 sub-items, en este orden.

Usar datos sintéticos y dobles locales en todos los casos, sin red.

## R1 — Listado sin selección

- [x] (1) Escribir test que falla para R1 al comprobar que solo se consultan cuentas
- [x] (2) Implementación mínima que lo pasa
- [x] (3) Refactor con tests verdes

## R2 — Selección explícita

- [x] (1) Escribir test que falla para R2 al combinar IDs repetidos, desconocidos y dos cuentas con un mismo ID de preset
- [x] (2) Implementación mínima que lo pasa
- [x] (3) Refactor con tests verdes

## R3 — Solo lectura

- [x] (1) Escribir test que falla para R3 al rechazar rutas ajenas, redirecciones y mutaciones, y comprobar que el entorno permanece intacto
- [x] (2) Implementación mínima que lo pasa
- [x] (3) Refactor con tests verdes

## R4 — Paginación y límites

- [x] (1) Escribir test que falla para R4 al simular varias páginas, bucle, 429, espera agotada y fallo aislado
- [x] (2) Implementación mínima que lo pasa
- [x] (3) Refactor con tests verdes

## R5 — Inventario

- [x] (1) Escribir test que falla para R5 al distinguir falso, cero y datos ausentes entre lista y detalle
- [x] (2) Implementación mínima que lo pasa
- [x] (3) Refactor con tests verdes

## R6 — Referencia

- [x] (1) Escribir test que falla para R6 al comparar diez nombres, duplicados, diferencias y referencia inferida, empate y referencia omitida con inventario parcial o completo
- [x] (2) Implementación mínima que lo pasa
- [x] (3) Refactor con tests verdes

## R7 — Asignaciones

- [x] (1) Escribir test que falla para R7 al contrastar dispositivo y tramos con listas vacías, inválidas y parcialmente resueltas
- [x] (2) Implementación mínima que lo pasa
- [x] (3) Refactor con tests verdes

## R8 — Batería y luz

- [x] (1) Escribir test que falla para R8 al verificar conteos y motivos con activadores repetidos, deshabilitados y desconocidos
- [x] (2) Implementación mínima que lo pasa
- [x] (3) Refactor con tests verdes

## R9 — Origen REST

- [x] (1) Escribir test que falla para R9 al probar las tres clases de origen sin afirmar recepción por webhook
- [x] (2) Implementación mínima que lo pasa
- [x] (3) Refactor con tests verdes

## R10 — Evidencia

- [x] (1) Escribir test que falla para R10 al verificar los dos archivos por cuenta, trece respuestas y ausencia de datos sensibles incluso ante errores
- [x] (2) Implementación mínima que lo pasa
- [x] (3) Refactor con tests verdes
