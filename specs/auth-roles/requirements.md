---
feature: "auth-roles"
status: draft        # draft | approved
tags: [harness, spec]
---

# Requisitos — [[auth-roles]]

> Feature #9 · issue TIV-8 · prioridad P2.
> Notación EARS. Cada requisito tiene id único R<n>, inmutable una vez aprobado.
> Ver [[design]] para las decisiones técnicas, [[../../docs/architecture|architecture]]
> para las reglas de arquitectura y [[../data-model/requirements|data-model]] (R8, R9)
> para la tabla `users` y `incident_events.actor_user_id` ya existentes.

Criterios de aceptación de `feature_list.json` → requisitos:

| Criterio | Requisitos |
|---|---|
| Ver el tablero no requiere sesión | R1 |
| Toda acción que llama a la API de Tive exige sesión en front y backend | R2, R3, R4 |
| Roles `admin` y `monitorista` con permisos definidos | R5, R7 |
| Cada acción registra quién la hizo | R6 |
| (Configuración, higiene de secretos y arquitectura) | R8, R9, R10 |

## Requisitos funcionales

### Acceso público y ciclo de sesión

- **R1**: WHEN una petición HTTP consulta una ruta pública de lectura del tablero (p. ej. `GET /health` y las rutas de lectura que se registren sin middleware de sesión), THE SYSTEM SHALL responder sin exigir cookie ni cabecera de sesión (`200`), incluso si el cliente envía una cookie ausente o caducada. Verificable con un test HTTP sobre `createApp` sin sesión y con cookie expirada.
- **R2**: WHEN `POST /auth/login` recibe un cuerpo JSON `{ email, password }` válido, THE SYSTEM SHALL buscar el usuario en `users` comparando `lower(email)` (`specs/data-model/requirements.md` R9), verificar `password` contra `users.password_hash` con `scrypt` (`node:crypto`) y comparación en tiempo constante (`timingSafeEqual`), actualizar `users.last_login_at`, emitir una cookie de sesión `HttpOnly` (`SameSite=Lax`, `Path=/`) firmada con `AUTH_SESSION_SECRET` y responder `200` con `{ id, email, role }` sin `password_hash`; IF el correo no existe, el cuerpo es inválido o la contraseña no coincide, THEN THE SYSTEM SHALL responder `401` (o `400` si falta el JSON/campos) con un mensaje genérico que no revele si el correo existe. Verificable con tests unitarios y de integración contra Postgres.
- **R3**: WHEN `POST /auth/logout` se invoca, THE SYSTEM SHALL limpiar la cookie de sesión (`Max-Age=0`) y responder `204`; WHEN `GET /auth/me` se invoca con una sesión válida, THE SYSTEM SHALL responder `200` con `{ id, email, role }`; y IF `GET /auth/me` se invoca sin cookie o con una firma inválida o expirada, THEN THE SYSTEM SHALL responder `401`. Verificable con tests HTTP sobre `authRoutes`.

### Protección de acciones y autorización por roles

- **R4**: WHEN cualquier ruta protegida (toda acción que llama a `TiveApiClient` o gestiona usuarios/conciliación) recibe una petición sin sesión válida o con sesión expirada, THE SYSTEM SHALL rechazar la petición con `401 Unauthorized` antes de invocar el caso de uso o el cliente de Tive. Verificable con un test de middleware HTTP con rutas protegidas falsas y reales.
- **R5**: WHEN un usuario autenticado solicita una acción protegida, THE SYSTEM SHALL comprobar que su rol (`admin` o `monitorista`) posee el permiso requerido por la matriz de permisos aprobada (`tive:alert:write`, `tive:sync:run`, `users:manage`); IF el rol no tiene el permiso requerido, THEN THE SYSTEM SHALL responder `403 Forbidden` sin ejecutar la acción ni llamar a Tive. Verificable con tests unitarios de autorización para ambos roles.
- **R6**: WHEN un usuario autenticado ejecuta con éxito una acción protegida, THE SYSTEM SHALL propagar su `actorUserId` (`users.id`) al caso de uso: para acciones sobre incidencias (#10) lo entrega para persistirlo en `incident_events.actor_user_id` (`specs/data-model/requirements.md` R8), y para acciones administrativas/conciliación emite un registro de auditoría estructurado con `actorUserId`, `action`, `targetId` y `occurredAt`. Verificable con tests unitarios de los casos de uso de `auth` y del contexto de actor inyectado.

### Gestión de usuarios y configuración

- **R7**: WHEN un usuario con rol `admin` invoca `POST /auth/users` (`{ email, password, role }`), `GET /auth/users` o `PATCH /auth/users/:id/role` (`{ role }`), THE SYSTEM SHALL validar email, contraseña (mínimo 8 caracteres) y rol (`admin` | `monitorista`), hashear la contraseña con `scrypt` y sal aleatoria antes de guardar en `users`, y responder `201`/`200` sin `password_hash`; IF `lower(email)` ya existe en `users`, THEN THE SYSTEM SHALL responder `409 Conflict`; IF el usuario autenticado tiene rol `monitorista`, THEN THE SYSTEM SHALL responder `403 Forbidden`. Verificable con tests HTTP y de integración contra Postgres.
- **R8**: WHEN se carga la configuración de autenticación mediante `loadAuthConfig(env)` en `apps/api/src/config/config.ts` (siguiendo el patrón de `loadTiveConfig` sin alterar `loadConfig`), THE SYSTEM SHALL leer `AUTH_SESSION_SECRET` (obligatorio, mínimo 32 caracteres) y `AUTH_SESSION_TTL_HOURS` (entero positivo, por defecto `12`) desde `env`, lanzando `ConfigError` que nombra la variable sin su valor si falta o es inválida; y SHALL exponer un comando explícito `auth:seed-admin` para crear/actualizar idempotente el primer `admin` desde entorno (`ADMIN_EMAIL`, `ADMIN_PASSWORD`) sin contraseñas fijas en código. Todas las variables nuevas de runtime SHALL constar en `CONFIG_ENV_VARS`, `.env.example` y `docs/conventions.md`. Verificable con tests unitarios de `loadAuthConfig` y `CONFIG_ENV_VARS`.

### Seguridad y arquitectura

- **R9**: THE SYSTEM SHALL garantizar que ninguna respuesta HTTP, mensaje de error ni traza de auditoría del módulo `auth` incluya `password`, `password_hash`, `AUTH_SESSION_SECRET` ni el valor completo de la cookie de sesión. Verificable con tests unitarios con marcadores secretos.
- **R10**: THE SYSTEM SHALL organizar `apps/api/src/auth/` según [[../../docs/architecture|architecture]]: entidades, matriz de permisos, errores de dominio y puertos (`UserRepository`, `PasswordHasher`, `SessionService`, `AuditLogger`) en `domain/` sin imports de `hono`, `pg`, `drizzle` ni `infrastructure/`; casos de uso (`Login`, `GetCurrentUser`, `ListUsers`, `CreateUser`, `ChangeUserRole`) en `application/` dependiendo solo de puertos de `domain/`; y adaptadores (`DrizzleUserRepository`, `ScryptPasswordHasher`, `HmacSessionService`, middleware Hono y `auth.routes.ts`) en `infrastructure/`, cumpliendo `apps/api/src/architecture.test.ts` y un test de presencia del módulo.

## Fuera de alcance

- Componentes visuales Svelte en `apps/web/` (pantalla de login, botones protegidos y guardias de UI): `apps/web/` aún no existe y se construye en #11 `web-dashboard` consumiendo los endpoints definidos aquí.
- Implementación de los endpoints de incidencias (#10 `alert-status-sync`) o conciliación manual (#7 `reconciliation`), que aplicarán el middleware `requireAuth`/`requirePermission` definido en #9.
- Registro público de usuarios, recuperación de contraseña por email, OAuth/SSO externo para operadores o MFA.
- Tabla persistente `sessions` para revocación individual antes del TTL (puede añadirse en una migración futura si se requiere).

## Preguntas abiertas

> Decisiones que requieren validación humana al aprobar la spec; cada punto incluye la propuesta por defecto adoptada en [[design]].

1. **Matriz de permisos entre `admin` y `monitorista`**: `feature_list.json` #9 indica expresamente *"Roles admin y monitorista (permisos por definir)"*.
   - **Propuesta por defecto**:
     | Acción / Recurso | Público (sin sesión) | `monitorista` | `admin` |
     |---|---|---|---|
     | Ver tablero, incidencias, mapa y gráficas (`GET /health`, futuras lecturas) | Sí | Sí | Sí |
     | Iniciar/cerrar sesión y consultar sesión (`POST /auth/login`, `POST /auth/logout`, `GET /auth/me`) | Sí (login) | Sí | Sí |
     | Cambiar estado de incidencia/alerta y comentar en Tive (#10) | No (401) | Sí | Sí |
     | Consultar estado en vivo en Tive (acciones puntuales bajo demanda) | No (401) | Sí | Sí |
     | Disparar conciliación manual con Tive (#7) | No (401) | No (403) | Sí |
     | Gestionar usuarios y roles (`GET/POST /auth/users`, `PATCH /auth/users/:id/role`) | No (401) | No (403) | Sí |
2. **Mecanismo de sesión: cookie `HttpOnly` firmada (stateless) vs tabla `sessions` en Postgres**:
   - **Propuesta por defecto**: Cookie `HttpOnly`, `SameSite=Lax`, `Path=/` con payload firmado (HMAC-SHA256 sobre `{ sub, role, exp }` con `AUTH_SESSION_SECRET`). No requiere nueva migración sobre el esquema de #2 y es compatible con `apps/web` en el mismo origen/proxy.
3. **Alcance del criterio *"en front y backend"* cuando `apps/web/` aún no existe**: `feature_list.json` #9 lista `apps/web/`, pero #11 (`web-dashboard`) todavía está `pending` y no hay carpeta `apps/web/`.
   - **Propuesta por defecto**: #9 entrega el módulo completo en `apps/api/src/auth/` y deja documentado el contrato HTTP (`POST /auth/login`, `POST /auth/logout`, `GET /auth/me`, `401`/`403`) para que #11 implemente el formulario de login y oculte/deshabilite las acciones protegidas en el navegador.
4. **Auditoría de acciones administrativas sin `incident_id`**: `incident_events.actor_user_id` (#2) cubre acciones sobre incidencias, pero crear usuarios o lanzar conciliación no tiene `incident_id`.
   - **Propuesta por defecto**: Propagar `actorUserId` al contexto de los casos de uso de incidencias (#10 → `incident_events.actor_user_id`) y emitir un evento JSON estructurado por `AuditLogger` (`stdout`) para acciones administrativas (`users:manage`, `tive:sync:run`), sin añadir tabla nueva en #9.
5. **Bootstrap del primer administrador**:
   - **Propuesta por defecto**: Comando explícito `pnpm --filter @tive/api auth:seed-admin` que lee `ADMIN_EMAIL` y `ADMIN_PASSWORD` y hace upsert idempotente del primer usuario `admin`, sin crear usuarios al arrancar la API.

## Aprobación

- [ ] Aprobado por humano (fecha: ____-__-__) ← usar YYYY-MM-DD; gate obligatorio antes de implementar
