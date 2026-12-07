---
feature: "alert-catalog"
status: draft        # draft | approved
tags: [harness, spec]
---

# Requisitos — [[alert-catalog]]

> Feature #12 · issue TIV-12 · prioridad P2.
> Notación EARS. Cada requisito tiene id único R<n>, inmutable una vez aprobado.
> Ver [[design]] para las decisiones técnicas, [[../../docs/architecture|architecture]]
> para las reglas de arquitectura, [[../../docs/design/maqueta|maqueta]]
> («Administración → Catálogo de severidad») para la referencia visual, y
> [[../../docs/tive/webhook|webhook]] / [[../../docs/tive/api|api]] para las
> categorías de alerta documentadas.

Criterios de aceptación de `feature_list.json` → requisitos:

| Criterio | Requisitos |
|---|---|
| Cada tipo de alerta tiene severidad y protocolo, con valores iniciales | R1, R2, R3, R4 |
| Solo el admin edita el catálogo y la edición queda en `audit_log` | R6, R7, R9 |
| La incidencia muestra su severidad y el protocolo sugerido | R5, R8 |
| (Arquitectura, permisos e higiene de secretos) | R10 |

## Requisitos funcionales

### Esquema, catálogo inicial y valores por defecto

- **R1**: THE SYSTEM SHALL crear la tabla `alert_catalog` mediante una migración Drizzle propia en `apps/api/drizzle/` con: `id` uuid clave primaria (`gen_random_uuid()`), `alert_type` texto `NOT NULL UNIQUE`, `alert_type_id` entero anulable (`AlertTypeId` de Tive cuando se confirme), `label` texto `NOT NULL`, `severity` texto `NOT NULL` con CHECK `IN ('critica', 'relevante', 'ordinaria')`, `protocol_steps` jsonb `NOT NULL DEFAULT '[]'`, `response_target_minutes` entero `NOT NULL` con CHECK `> 0`, `is_default_pending` booleano `NOT NULL DEFAULT false`, `updated_by_user_id` uuid anulable FK → `users(id)` `ON DELETE RESTRICT`, `created_at` timestamptz `NOT NULL DEFAULT now()` y `updated_at` timestamptz `NOT NULL DEFAULT now()`. Verificable con un test de integración contra Postgres scratch que aplica la migración y comprueba columnas y constraints.
- **R2**: WHEN se ejecuta el inicializador idempotente del catálogo (`seedAlertCatalog`), THE SYSTEM SHALL insertar con `INSERT ... ON CONFLICT (alert_type) DO NOTHING` las entradas iniciales propuestas para las categorías documentadas en [[../../docs/tive/webhook#Flujos y suscripción|webhook]] (§ Flujos y suscripción y § Campos de alert: temperatura, batería, geocerca, impacto, luz, humedad, presión, conectividad, retraso, parada — códigos exactos `AlertType`/`AlertTypeId` marcados *por confirmar en #4*), cada una con `severity` (`critica` | `relevante` | `ordinaria`), `protocol_steps` ordenados no vacíos y `response_target_minutes > 0`; ejecutar el inicializador dos veces o tras una edición del `admin` SHALL conservar las ediciones previas sin sobrescribirlas. Verificable con un test de integración sobre Postgres scratch.
- **R3**: WHEN se resuelve un `alert_type` que no existe en `alert_catalog`, THE SYSTEM SHALL devolver los valores por defecto (`severity = 'relevante'`, pasos base de revisión en `protocol_steps`, `response_target_minutes = 30`, `isDefaultPending = true`) y marcar esa entrada como pendiente para que el `admin` la complete; WHEN un `admin` edita y guarda esa entrada mediante R6, THE SYSTEM SHALL limpiar `is_default_pending = false`. Verificable con tests unitarios y de integración.
- **R4**: THE SYSTEM SHALL aislar la resolución de severidad detrás de un puerto/caso de uso de dominio (`ResolveAlertCatalogEntry`) que acepta opcionalmente un campo personalizado de severidad procedente de `alerts.raw` (preparado para cuando #4 confirme si Tive envía severidad en `CustomFields` / `CUSTOM_FIELD_*_VALUE` de [[../../docs/tive/webhook#Campos de alert|webhook]]): IF ese campo personalizado mapea a `critica`, `relevante` u `ordinaria`, THEN THE SYSTEM SHALL usar esa severidad manteniendo el protocolo y la meta de atención del catálogo; WHILE no exista o no sea mapeable, THE SYSTEM SHALL usar la severidad del catálogo (o el valor por defecto de R3). Verificable con tests unitarios con y sin campo personalizado.

### API pública de lectura y escritura restringida a `admin`

- **R5**: WHEN cualquier visitante (con o sin sesión) consulta `GET /api/alert-catalog`, THE SYSTEM SHALL responder `200` JSON con el listado de entradas (`id`, `alertType`, `alertTypeId`, `label`, `severity`, `protocolSteps`, `responseTargetMinutes`, `isDefaultPending`, `updatedAt` en ISO 8601 UTC) sin exigir sesión ni exponer `users` ni `password_hash`; y WHEN se consultan `GET /api/dashboard/incidents` y `GET /api/dashboard/incidents/{id}` (#11), THE SYSTEM SHALL incluir en la proyección pública de cada incidencia los campos resueltos `severity`, `protocolSteps`, `responseTargetMinutes` y `catalogPending` a partir de `alertType` (o el valor por defecto de R3 si no existe). Verificable con tests HTTP sobre `createApp` sin sesión.
- **R6**: WHEN un usuario autenticado con rol `admin` invoca `POST /api/alert-catalog` o `PUT /api/alert-catalog/:alertType` con `{ label, severity, protocolSteps, responseTargetMinutes }` válidos (`severity` en `critica` | `relevante` | `ordinaria`, `protocolSteps` array no vacío de strings no vacíos, `responseTargetMinutes` entero `> 0`), THE SYSTEM SHALL persistir la entrada fijando `is_default_pending = false` y `updated_by_user_id = actor.userId` y responder `201`/`200`; IF la entrada es inválida, THEN THE SYSTEM SHALL responder `400`; IF no hay sesión válida, THEN THE SYSTEM SHALL responder `401`; y IF el usuario tiene rol `monitorista`, THEN THE SYSTEM SHALL responder `403 Forbidden` sin modificar `alert_catalog`. Verificable con tests HTTP y de integración para `admin`, `monitorista` y anónimo.
- **R7**: WHEN un `admin` crea o edita una entrada del catálogo mediante R6, THE SYSTEM SHALL persistir un registro en `audit_log` (tabla de #9) mediante `AuditLogger` con `actorUserId = actor.userId`, `action` (`'alert_catalog:create'` | `'alert_catalog:update'`), `targetId = alertType` y `detail` con el resumen del cambio (valores anterior/nuevo de `severity`, `responseTargetMinutes` y número de pasos, sin secretos). Verificable con un test de integración que inspecciona `audit_log`.

### Interfaz web en `apps/web/`

- **R8**: WHEN un visitante (con o sin sesión) visualiza la cola de atención y el detalle de una incidencia en `apps/web/` (integración sobre #11 según [[../../docs/design/maqueta|maqueta]]), THE SYSTEM SHALL mostrar el distintivo de severidad (`Crítica`, `Relevante` u `Ordinaria`, sustituyendo cualquier severidad fija de prototipo) con indicador visual si `catalogPending` es verdadero, y en el detalle SHALL mostrar el protocolo sugerido (pasos ordenados) y la meta de atención en minutos, manteniendo toda hora visible en `America/Mexico_City` («Hora de México»). Verificable con tests Playwright usando fixtures locales.
- **R9**: WHEN un usuario con rol `admin` abre la vista «Administración → Catálogo de severidad» en `apps/web/` ([[../../docs/design/maqueta|maqueta]]), THE SYSTEM SHALL listar las entradas del catálogo destacando las pendientes (`isDefaultPending = true`) y permitir editar y guardar severidad, pasos ordenados del protocolo y meta de atención en minutos (`PUT /api/alert-catalog/:alertType`), mostrando confirmación al guardar o aviso ante `401`/`403`; WHILE el usuario no tenga sesión o tenga rol `monitorista`, THE SYSTEM SHALL ocultar la vista de Administración y bloquear su acceso en la UI. Verificable con tests Playwright para `admin`, `monitorista` y visitante anónimo.

### Arquitectura y seguridad

- **R10**: THE SYSTEM SHALL organizar `apps/api/src/alert-catalog/` según [[../../docs/architecture|architecture]]: entidades, tipos, errores de dominio y puertos (`AlertCatalogRepository`, `SeverityOverrideReader`) en `domain/` sin imports de `hono`, `pg`, `drizzle` ni `infrastructure/`; casos de uso (`ListAlertCatalog`, `ResolveAlertCatalogEntry`, `UpsertAlertCatalogEntry`) en `application/` dependiendo solo de puertos de `domain/` y `AuditLogger` de `auth/domain/`; y adaptadores (`DrizzleAlertCatalogRepository`, `alert-catalog.routes.ts`, `seed-catalog.ts`) en `infrastructure/`, restringiendo la escritura al permiso de `admin` (`catalog:manage`), cumpliendo `apps/api/src/architecture.test.ts` y un test de presencia del módulo, sin filtrar secretos ni `password_hash` en respuestas o errores.

## Fuera de alcance

- Captura de payloads reales de Tive para confirmar los códigos exactos de `AlertType` / `AlertTypeId` o el nombre de un eventual campo personalizado de severidad (feature #4 `webhook-live-test`).
- Cambio de estado de incidencias, observaciones del monitorista y `PUT` de estado en Tive (feature #10 `alert-status-sync`), así como conciliación manual (feature #7 `reconciliation`).
- Avisos audibles/voz en SSE (feature #13), filtros avanzados/exportación Excel (feature #14) y analítica por severidad (feature #15).
- Persistencia por usuario/incidencia del progreso de cada paso del protocolo (ver Preguntas para el humano #4).

## Decisiones tomadas

> Decisiones vinculantes del humano (2026-12-07), incorporadas sin reabrirse:

1. **Acceso público vs sesión**: sin sesión solo se lee; todo lo que llega por webhook es público (incluida la lectura del catálogo en `GET /api/alert-catalog` y severidad/protocolo en el tablero); todo lo que usa la API de Tive o edita configuración/usuarios/catálogo exige sesión.
2. **Roles (`monitorista` y `admin`)**: `monitorista` = cambiar estado de incidencias o alertas, escribir observaciones, consultar Tive en vivo y exportar; `admin` = lo mismo + conciliación manual + usuarios + catálogo de severidad. Solo `admin` edita el catálogo (R6, R9).
3. **Auditoría**: las acciones administrativas de edición/creación del catálogo quedan persistidas en `audit_log` (tabla de #9, R7); las acciones operativas sobre incidencias quedan en `incident_events` (#10).
4. **Observaciones solo locales**: las observaciones se guardan solo en nuestro sistema (#10); no se comenta en Tive.
5. **Cierre del sensor vs resolución**: el cierre del sensor (`closed_at`) no resuelve la incidencia; la resuelve una persona (#10).
6. **Zona horaria**: las horas visibles en la UI se muestran en hora de México (`America/Mexico_City`).
7. **Sin severidad nativa en Tive**: Tive no envía severidad por defecto; R4 deja aislado el punto de extensión por si #4 confirma que llega en un campo personalizado, sin depender de él.
8. **Códigos `AlertType` / `AlertTypeId`**: no se inventan códigos; se toman únicamente las categorías documentadas en `docs/tive/webhook.md` marcando los códigos exactos como *por confirmar en #4*.

## Preguntas para el humano

1. **Valores iniciales propuestos de severidad y meta de atención para las categorías de `docs/tive/webhook.md`**:
   - **Recomendación**: Usar claves provisionales normalizadas (*por confirmar en #4*) para las 10 categorías citadas en `docs/tive/webhook.md`:
     - `Crítica`: temperatura (meta 15 min), impacto/shock (15 min), batería (20 min).
     - `Relevante`: geocerca (30 min), luz (30 min), humedad (30 min), presión (30 min), conectividad (45 min), retraso (45 min).
     - `Ordinaria`: parada (60 min).
     Al confirmarse los `AlertType`/`AlertTypeId` reales en #4, se actualizan las claves en el catálogo sin cambiar la estructura.
2. **Materialización automática en `alert_catalog` ante un `AlertType` desconocido**:
   - **Recomendación**: Al resolver un `alert_type` ausente, además de devolver el valor por defecto (R3), insertarlo con `INSERT ... ON CONFLICT (alert_type) DO NOTHING` (`is_default_pending = true`) para que aparezca de inmediato en «Administración → Catálogo de severidad» listo para que el `admin` lo edite, en lugar de obligarle a teclear el código exacto manualmente.
3. **Permiso específico `catalog:manage` en `ROLE_PERMISSIONS` vs reutilizar `users:manage`**:
   - **Recomendación**: Añadir `'catalog:manage'` en `auth/domain/auth-types.ts` asignado únicamente a `admin` (sin alterar `monitorista`), para mantener separadas las autorizaciones y auditorías de catálogo y usuarios.
4. **Checklist del protocolo en el detalle de la incidencia: guía visual vs pasos persistidos**:
   - `docs/design/maqueta.md` menciona "Protocolo (checklist)" mientras `feature_list.json` #12 pide "protocolo sugerido".
   - **Recomendación**: Mostrar el protocolo sugerido como checklist visual de guía en #12 (sin persistir el estado de cada casilla en Postgres); si más adelante se requiere guardar qué paso marcó cada monitorista en `incident_events`, añadirlo como extensión en #10.

## Aprobación

- [ ] Aprobado por humano (fecha: ____-__-__) ← usar YYYY-MM-DD; gate obligatorio antes de implementar
