---
feature: "tive-api-client"
status: draft        # draft | approved
tags: [harness, spec]
---

# Tareas — [[tive-api-client]]

> Disciplina TDD. Cada tarea corresponde a un requisito de [[requirements]] y
> tiene siempre los mismos 3 sub-items, en este orden.

## R1 — Configuración y credenciales de Tive solo desde variables de entorno

- [ ] (1) Escribir test que falla para R1 (`loadTiveConfig(env)`, `CONFIG_ENV_VARS`, errores sin secretos y completitud de `.env.example`)
- [ ] (2) Implementación mínima que lo pasa
- [ ] (3) Refactor con tests verdes

## R2 — Autenticación `client_credentials` (`POST /authenticate`)

- [ ] (1) Escribir test que falla para R2 (`multipart/form-data`, sin `revoke_existing_tokens` o `false`, y parseo de `expires_in` string/número)
- [ ] (2) Implementación mínima que lo pasa
- [ ] (3) Refactor con tests verdes

## R3 — Caché de token único compartido, single-flight y renovación preventiva

- [ ] (1) Escribir test que falla para R3 (reutilización, concurrencia y margen preventivo)
- [ ] (2) Implementación mínima que lo pasa
- [ ] (3) Refactor con tests verdes

## R4 — Renovación reactiva ante `401 Unauthorized`

- [ ] (1) Escribir test que falla para R4 (invalida, renueva y reintenta 1 vez; `TiveAuthError` si persiste 401 o si `/authenticate` responde 401)
- [ ] (2) Implementación mínima que lo pasa
- [ ] (3) Refactor con tests verdes

## R5 — Cabeceras obligatorias (`Authorization` y `x-tive-account-id`)

- [ ] (1) Escribir test que falla para R5 (`x-tive-account-id` en envíos/dispositivos/alertas, omitido en `/Accounts`)
- [ ] (2) Implementación mínima que lo pasa
- [ ] (3) Refactor con tests verdes

## R6 — Paginación automática siguiendo `next` y tope `PageSize <= 50`

- [ ] (1) Escribir test que falla para R6 (múltiples páginas, tope 50, reescritura de origen completo a `baseUrl` y corte de bucle)
- [ ] (2) Implementación mínima que lo pasa
- [ ] (3) Refactor con tests verdes

## R7 — Rate limit preventivo (100 req/min) y manejo de `429` + `Retry-After`

- [ ] (1) Escribir test que falla para R7 (clave `método + plantilla + cuenta`, `Retry-After` numérico/HTTP-date con tope y máx. 3 reintentos, freno preventivo de 100 req/min)
- [ ] (2) Implementación mínima que lo pasa
- [ ] (3) Refactor con tests verdes

## R8 — Manejo diferenciado de `4xx` (sin reintento) vs `5xx`/timeout (máx. 3 reintentos)

- [ ] (1) Escribir test que falla para R8 (`400`/`403`/`404` 1 intento; `500`/`503`/timeout reintenta hasta 3 veces con backoff)
- [ ] (2) Implementación mínima que lo pasa
- [ ] (3) Refactor con tests verdes

## R9 — Operaciones de lectura, formato de fechas UTC y tolerancia de esquema

- [ ] (1) Escribir test que falla para R9 (un test por operación de `Shipments`, `Devices`, `Accounts`, `ShipmentIds` con comas, `States` repetido, fechas ISO UTC y campos extra/`null`)
- [ ] (2) Implementación mínima que lo pasa
- [ ] (3) Refactor con tests verdes

## R10 — Actualización del estado de resolución (`PUT /Shipments/{shipmentId}/alerts/{alertId}/status`)

- [ ] (1) Escribir test que falla para R10 (`0`/`1`/`2` con `200` vacío y rechazo local de `3`/inválidos)
- [ ] (2) Implementación mínima que lo pasa
- [ ] (3) Refactor con tests verdes

## R11 — Cero fuga de secretos en errores y logs

- [ ] (1) Escribir test que falla para R11 (ausencia de `client_secret`, `access_token` y `Authorization` en errores)
- [ ] (2) Implementación mínima que lo pasa
- [ ] (3) Refactor con tests verdes

## R12 — Arquitectura Clean Architecture en `apps/api/src/tive-api/`

- [ ] (1) Escribir test que falla para R12 (test de presencia de `tive-api/domain/` e `infrastructure/` sin `application/`, más aislamiento en `architecture.test.ts`)
- [ ] (2) Implementación mínima que lo pasa
- [ ] (3) Refactor con tests verdes
