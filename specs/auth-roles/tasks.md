---
feature: "auth-roles"
status: draft        # draft | approved
tags: [harness, spec]
---

# Tareas — [[auth-roles]]

> Disciplina TDD. Cada tarea corresponde a un requisito de [[requirements]] y
> tiene siempre los mismos 3 sub-items, en este orden.

## R1 — Lecturas públicas del tablero sin sesión

- [ ] (1) Escribir test que falla para R1 (acceso público sin cookie ni con cookie expirada)
- [ ] (2) Implementación mínima que lo pasa
- [ ] (3) Refactor con tests verdes

## R2 — Inicio de sesión (`POST /auth/login`) y `lower(email)`

- [ ] (1) Escribir test que falla para R2 (login válido con `scrypt`, actualización `last_login_at`, cookie `HttpOnly`, 401 genérico)
- [ ] (2) Implementación mínima que lo pasa
- [ ] (3) Refactor con tests verdes

## R3 — Cierre de sesión (`POST /auth/logout`) y consulta (`GET /auth/me`)

- [ ] (1) Escribir test que falla para R3 (logout limpia cookie, `/auth/me` 200 con sesión y 401 sin ella)
- [ ] (2) Implementación mínima que lo pasa
- [ ] (3) Refactor con tests verdes

## R4 — Protección obligatoria (401) en acciones hacia la API de Tive

- [ ] (1) Escribir test que falla para R4 (`requireAuth` rechaza con 401 antes de ejecutar caso de uso)
- [ ] (2) Implementación mínima que lo pasa
- [ ] (3) Refactor con tests verdes

## R5 — Autorización por roles (`admin` y `monitorista`)

- [ ] (1) Escribir test que falla para R5 (`requirePermission` devuelve 403 si el rol no tiene el permiso)
- [ ] (2) Implementación mínima que lo pasa
- [ ] (3) Refactor con tests verdes

## R6 — Registro de auditoría (`actorUserId`) por acción

- [ ] (1) Escribir test que falla para R6 (propagación de `actorUserId` y registro estructurado)
- [ ] (2) Implementación mínima que lo pasa
- [ ] (3) Refactor con tests verdes

## R7 — Gestión de usuarios por `admin` (`GET/POST /auth/users`, `PATCH .../role`)

- [ ] (1) Escribir test que falla para R7 (CRUD de usuarios por `admin`, 409 email duplicado, 403 para `monitorista`)
- [ ] (2) Implementación mínima que lo pasa
- [ ] (3) Refactor con tests verdes

## R8 — Configuración `loadAuthConfig` y comando `auth:seed-admin`

- [ ] (1) Escribir test que falla para R8 (`AUTH_SESSION_SECRET`, `AUTH_SESSION_TTL_HOURS`, `CONFIG_ENV_VARS`, `.env.example`, `seed-admin`)
- [ ] (2) Implementación mínima que lo pasa
- [ ] (3) Refactor con tests verdes

## R9 — Higiene de secretos en respuestas, errores y logs

- [ ] (1) Escribir test que falla para R9 (ningún error, respuesta o log contiene `password`, `password_hash` ni `AUTH_SESSION_SECRET`)
- [ ] (2) Implementación mínima que lo pasa
- [ ] (3) Refactor con tests verdes

## R10 — Arquitectura Clean Architecture en `apps/api/src/auth/`

- [ ] (1) Escribir test que falla para R10 (presencia de `domain/`/`application/`/`infrastructure/`, aislamiento en `architecture.test.ts`)
- [ ] (2) Implementación mínima que lo pasa
- [ ] (3) Refactor con tests verdes
