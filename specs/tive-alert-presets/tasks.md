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

- [ ] (1) Escribir test que falla para R1 al comprobar que solo se consultan cuentas
- [ ] (2) Implementación mínima que lo pasa
- [ ] (3) Refactor con tests verdes

## R2 — Selección explícita

- [ ] (1) Escribir test que falla para R2 al combinar IDs repetidos, desconocidos y dos cuentas con un mismo ID de preset
- [ ] (2) Implementación mínima que lo pasa
- [ ] (3) Refactor con tests verdes

## R3 — Solo lectura

- [ ] (1) Escribir test que falla para R3 al rechazar rutas ajenas, redirecciones y mutaciones, y comprobar que el entorno permanece intacto
- [ ] (2) Implementación mínima que lo pasa
- [ ] (3) Refactor con tests verdes

## R4 — Paginación y límites

- [ ] (1) Escribir test que falla para R4 al simular varias páginas, bucle, 429, espera agotada y fallo aislado
- [ ] (2) Implementación mínima que lo pasa
- [ ] (3) Refactor con tests verdes

## R5 — Inventario

- [ ] (1) Escribir test que falla para R5 al distinguir falso, cero y datos ausentes entre lista y detalle
- [ ] (2) Implementación mínima que lo pasa
- [ ] (3) Refactor con tests verdes

## R6 — Referencia

- [ ] (1) Escribir test que falla para R6 al comparar diez nombres, duplicados, diferencias y referencia inferida, empate y referencia omitida con inventario parcial o completo
- [ ] (2) Implementación mínima que lo pasa
- [ ] (3) Refactor con tests verdes

## R7 — Asignaciones

- [ ] (1) Escribir test que falla para R7 al contrastar dispositivo y tramos con listas vacías, inválidas y parcialmente resueltas
- [ ] (2) Implementación mínima que lo pasa
- [ ] (3) Refactor con tests verdes

## R8 — Batería y luz

- [ ] (1) Escribir test que falla para R8 al verificar conteos y motivos con activadores repetidos, deshabilitados y desconocidos
- [ ] (2) Implementación mínima que lo pasa
- [ ] (3) Refactor con tests verdes

## R9 — Origen REST

- [ ] (1) Escribir test que falla para R9 al probar las tres clases de origen sin afirmar recepción por webhook
- [ ] (2) Implementación mínima que lo pasa
- [ ] (3) Refactor con tests verdes

## R10 — Evidencia

- [ ] (1) Escribir test que falla para R10 al verificar los dos archivos por cuenta, trece respuestas y ausencia de datos sensibles incluso ante errores
- [ ] (2) Implementación mínima que lo pasa
- [ ] (3) Refactor con tests verdes
