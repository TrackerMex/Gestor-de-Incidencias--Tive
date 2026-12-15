---
feature: "tive-alert-supervision"
status: approved        # draft | approved
tags: [harness, spec]
---

# Tareas — [[tive-alert-supervision]]

> Disciplina TDD. Cada tarea corresponde a un requisito de [[requirements]] y
> tiene siempre los mismos 3 sub-items, en este orden.

Usar cuentas, entidades y alertas sintéticas, transporte y reloj simulados. No usar datos reales ni credenciales.

## R1 — Acceso administrativo

- [x] (1) Escribir test que falla para R1 al comprobar ocultación y acceso directo en cada ruta, incluidos 401 y 403 locales sin solicitudes externas.
- [x] (2) Implementación mínima que lo pasa.
- [x] (3) Refactor con tests verdes.

## R2 — Selección expresa

- [x] (1) Escribir test que falla para R2 al listar cinco cuentas ficticias, seleccionar todas, repetir una y validar los rechazos de selección vacía o inválida.
- [x] (2) Implementación mínima que lo pasa.
- [x] (3) Refactor con tests verdes.

## R3 — Aislamiento

- [x] (1) Escribir test que falla para R3 al reutilizar IDs entre cuentas y verificar cabeceras, separación de resultados y ausencia de cambios en Tive, CLI y cuenta operativa.
- [x] (2) Implementación mínima que lo pasa.
- [x] (3) Refactor con tests verdes.

## R4 — Ejecución manual

- [x] (1) Escribir test que falla para R4 al simular doble clic, progreso independiente, finalización, reloj y recuperación de resultados en la misma sesión.
- [x] (2) Implementación mínima que lo pasa.
- [x] (3) Refactor con tests verdes.

## R5 — Errores y límites

- [x] (1) Escribir test que falla para R5 al combinar dos denegaciones remotas, un inventario vacío y éxitos, 429, lote de 101 entidades, continuación y reintento por cuenta.
- [x] (2) Implementación mínima que lo pasa.
- [x] (3) Refactor con tests verdes.

## R6 — Detalle de presets

- [x] (1) Escribir test que falla para R6 al comparar conteos discordantes, falso, cero, umbral de luz omitido y activación restringida por etapa.
- [x] (2) Implementación mínima que lo pasa.
- [x] (3) Refactor con tests verdes.

## R7 — Cobertura

- [x] (1) Escribir test que falla para R7 al distinguir una lista vacía, detalle faltante, denegación, referencia parcial y una regla de tránsito ausente en origen.
- [x] (2) Implementación mínima que lo pasa.
- [x] (3) Refactor con tests verdes.

## R8 — Envíos

- [x] (1) Escribir test que falla para R8 al combinar un envío activo cubierto solo por tramo, otro con dos listas vacías confirmadas, dos históricos sin reglas y uno con estado incierto.
- [x] (2) Implementación mínima que lo pasa.
- [x] (3) Refactor con tests verdes.

## R9 — Posibles duplicados

- [x] (1) Escribir test que falla para R9 al agrupar doce alertas sintéticas en seis grupos, probar tres IDs en un grupo y excluir repeticiones, datos incompletos, otro preset único, diferencias de clave y eventos fuera de 24 h.
- [x] (2) Implementación mínima que lo pasa.
- [x] (3) Refactor con tests verdes.

## R10 — Exploración

- [x] (1) Escribir test que falla para R10 al navegar de indicadores a filas, filtrar y cambiar de cuenta sin mezclar detalles, repetir lecturas ni confundir estados vacíos.
- [x] (2) Implementación mínima que lo pasa.
- [x] (3) Refactor con tests verdes.

## R11 — Privacidad y vigencia

- [x] (1) Escribir test que falla para R11 al revocar acceso durante la carga, cambiar sesión, recibir respuestas tardías, caducar resultados y verificar que datos sensibles de prueba no aparezcan en la respuesta, almacenamiento o registros.
- [x] (2) Implementación mínima que lo pasa.
- [x] (3) Refactor con tests verdes.

## R12 — Accesibilidad

- [x] (1) Escribir test que falla para R12 al recorrer la sección por teclado en Playwright a tres anchuras y dos temas, comprobar texto, foco, anuncios y ausencia de desbordamientos.
- [x] (2) Implementación mínima que lo pasa.
- [x] (3) Refactor con tests verdes.
