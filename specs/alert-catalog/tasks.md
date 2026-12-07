---
feature: "alert-catalog"
status: draft
tags: [harness, spec]
---

# Tareas — [[alert-catalog]]

> Disciplina TDD. Cada tarea corresponde a un requisito de [[requirements]] y
> tiene siempre los mismos 3 sub-items, en este orden.

## R1 — Tabla `alert_catalog` y migración Drizzle

- [ ] (1) Escribir test de integración que falla para R1 (tabla, columnas, CHECKs y FK en base scratch)
- [ ] (2) Implementación mínima que lo pasa
- [ ] (3) Refactor con tests verdes

## R2 — Seed idempotente inicial del catálogo con valores de la maqueta

- [ ] (1) Escribir test de integración que falla para R2 (Crítica 5 min, Relevante 10 min, Ordinaria 30 min; no sobrescribe ediciones al re-ejecutar)
- [ ] (2) Implementación mínima que lo pasa
- [ ] (3) Refactor con tests verdes

## R3 — Materialización automática para `AlertType` desconocido (`Relevante`, 10 min, `is_default_pending = true`)

- [ ] (1) Escribir test unitario y de integración que falla para R3 (inserta con `ON CONFLICT DO NOTHING` y `is_default_pending = true`; se limpia al editar)
- [ ] (2) Implementación mínima que lo pasa
- [ ] (3) Refactor con tests verdes

## R4 — Punto de extensión para severidad en campo personalizado de Tive (#4)

- [ ] (1) Escribir test unitario que falla para R4 (`ResolveAlertCatalogEntry` prioriza campo personalizado válido y cae al catálogo si falta)
- [ ] (2) Implementación mínima que lo pasa
- [ ] (3) Refactor con tests verdes

## R5 — API pública de lectura (`GET /api/alert-catalog` y enriquecimiento en dashboard)

- [ ] (1) Escribir test HTTP que falla para R5 (lectura anónima 200 y campos de severidad/protocolo en incidencias)
- [ ] (2) Implementación mínima que lo pasa
- [ ] (3) Refactor con tests verdes

## R6 — API de escritura exclusiva para `admin` con permiso `catalog:manage` (`POST`/`PUT /api/alert-catalog`)

- [ ] (1) Escribir test HTTP y de integración que falla para R6 (`admin` 200/201, `monitorista` 403, anónimo 401, inválido 400)
- [ ] (2) Implementación mínima que lo pasa
- [ ] (3) Refactor con tests verdes

## R7 — Auditoría persistente en `audit_log` al crear o editar el catálogo

- [ ] (1) Escribir test de integración que falla para R7 (fila en `audit_log` con `actorUserId`, `action`, `targetId` y `detail` sin secretos)
- [ ] (2) Implementación mínima que lo pasa
- [ ] (3) Refactor con tests verdes

## R8 — UI pública en `apps/web/`: severidad en cola/detalle y checklist visual de protocolo

- [ ] (1) Escribir test Playwright que falla para R8 (severidad, marca pendiente, checklist visual sin persistencia, meta y hora de México)
- [ ] (2) Implementación mínima que lo pasa
- [ ] (3) Refactor con tests verdes

## R9 — UI administrativa «Administración → Catálogo de severidad» en `apps/web/`

- [ ] (1) Escribir test Playwright que falla para R9 (`admin` edita y guarda; `monitorista` y anónimo no ven ni acceden a la vista)
- [ ] (2) Implementación mínima que lo pasa
- [ ] (3) Refactor con tests verdes

## R10 — Arquitectura Clean Architecture, permiso `catalog:manage` e higiene de secretos

- [ ] (1) Escribir test que falla para R10 (presencia de `alert-catalog/{domain,application,infrastructure}`, `architecture.test.ts` y ausencia de secretos)
- [ ] (2) Implementación mínima que lo pasa
- [ ] (3) Refactor con tests verdes
