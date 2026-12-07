---
feature: "auth-roles"
status: draft        # draft | approved
tags: [harness, spec]
---

# Tareas — [[auth-roles]]

> Disciplina TDD. Cada tarea corresponde a un requisito de [[requirements]] y
> tiene siempre los mismos 3 sub-items, en este orden.

## R1 — Lecturas públicas del tablero sin sesión

- [ ] (1) Escribir test que falla para R1 (`GET /health` y rutas públicas de `/api/dashboard/*` sin cookie ni con cookie expirada)
- [ ] (2) Implementación mínima que lo pasa
- [ ] (3) Refactor con tests verdes

## R2 — Inicio de sesión (`POST /api/auth/login`) y `lower(email)`

- [ ] (1) Escribir test que falla para R2 (login válido con `scrypt`, `last_login_at`, cookie `HttpOnly` + `Secure` en prod, 401 genérico)
- [ ] (2) Implementación mínima que lo pasa
- [ ] (3) Refactor con tests verdes

## R3 — Cierre de sesión (`POST /api/auth/logout`) y consulta (`GET /api/auth/me`)

- [ ] (1) Escribir test que falla para R3 (logout limpia cookie, `/api/auth/me` 200 con sesión y 401 sin ella)
- [ ] (2) Implementación mínima que lo pasa
- [ ] (3) Refactor con tests verdes

## R4 — Protección obligatoria (`401`) y relectura de usuario vigente

- [ ] (1) Escribir test que falla para R4 (`requireAuth` rechaza con 401, relee `users` por `sub` y refleja cambios de rol o borrado)
- [ ] (2) Implementación mínima que lo pasa
- [ ] (3) Refactor con tests verdes

## R5 — Autorización por roles según matriz aprobada (H2)

- [ ] (1) Escribir test que falla para R5 (`requirePermission` con `tive:alert:write`, `tive:read`, `tive:sync:run`, `users:manage` para `monitorista` y `admin`)
- [ ] (2) Implementación mínima que lo pasa
- [ ] (3) Refactor con tests verdes

## R6 — Auditoría persistente en `audit_log` (H3) y contexto `AuthActor`

- [ ] (1) Escribir test que falla para R6 (persistencia en `audit_log` tras `CreateUser`/`ChangeUserRole` y propagación de `actorUserId`)
- [ ] (2) Implementación mínima que lo pasa
- [ ] (3) Refactor con tests verdes

## R7 — Gestión de usuarios por `admin` (`GET/POST /api/auth/users`, `PATCH .../role`)

- [ ] (1) Escribir test que falla para R7 (CRUD de usuarios por `admin`, 409 email duplicado, 403 para `monitorista`)
- [ ] (2) Implementación mínima que lo pasa
- [ ] (3) Refactor con tests verdes

## R8 — Configuración `loadAuthConfig` / `loadSeedAdminConfig` y degradación `503`

- [ ] (1) Escribir test que falla para R8 (`AUTH_SESSION_SECRET`, `AUTH_SESSION_TTL_HOURS`, `ADMIN_*`, `CONFIG_ENV_VARS`, `.env.example`, `503` sin secreto)
- [ ] (2) Implementación mínima que lo pasa
- [ ] (3) Refactor con tests verdes

## R9 — Higiene de secretos en respuestas, errores y `audit_log`

- [ ] (1) Escribir test que falla para R9 (ningún error, respuesta o fila de `audit_log` contiene `password`, `password_hash` ni secretos)
- [ ] (2) Implementación mínima que lo pasa
- [ ] (3) Refactor con tests verdes

## R10 — Arquitectura Clean Architecture en `apps/api/src/auth/` y migración `audit_log`

- [ ] (1) Escribir test que falla para R10 (presencia de `domain/`/`application/`/`infrastructure/`, `audit_log` en esquema/migraciones, `architecture.test.ts`)
- [ ] (2) Implementación mínima que lo pasa
- [ ] (3) Refactor con tests verdes

## R11 — Login, indicador de sesión y guardias en `apps/web/` (tras #11)

- [ ] (1) Escribir test Playwright que falla para R11 (login UI, indicador de sesión, `401` → login y `403` → aviso)
- [ ] (2) Implementación mínima que lo pasa
- [ ] (3) Refactor con tests verdes

## R12 — Comando CLI `auth:seed-admin` idempotente

- [ ] (1) Escribir test de integración que falla para R12 (`auth:seed-admin` crea/actualiza `admin` y falla sin variables válidas)
- [ ] (2) Implementación mínima que lo pasa
- [ ] (3) Refactor con tests verdes
