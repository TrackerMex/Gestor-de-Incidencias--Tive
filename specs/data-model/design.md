---
feature: "data-model"
status: draft        # draft | approved
tags: [harness, spec]
---

# Diseño — [[data-model]]

> Ver [[requirements]] para los requisitos que este diseño implementa y
> [[../../docs/architecture|architecture]] para las reglas de capas del proyecto.
> Las decisiones marcadas "(propuesta)" dependen de las Preguntas abiertas de
> [[requirements]].

## Decisiones técnicas

- **Drizzle ORM (`drizzle-orm`) + `drizzle-kit`, con `pg` como driver**:
  el stack del proyecto ya fija Drizzle (ver
  [[../../docs/architecture|architecture]] § Estructura de módulo) y #1
  dejó `pg@8.23.1` elegido precisamente por ser compatible con Drizzle.
  Drizzle genera SQL versionado y auditable, sin magia en tiempo de
  ejecución. → R1, R2, R13
- **Migraciones SQL versionadas en `apps/api/drizzle/`** (journal +
  archivos, generados con `drizzle-kit generate`, nunca editados a mano
  salvo data migrations justificadas): la base se construye desde cero de
  forma reproducible y cada cambio posterior es una migración nueva (la
  crean #6–#10 si necesitan columnas). → R1, R2, R3
- **Comando explícito `db:migrate`** en `apps/api` que aplica
  `apps/api/drizzle/` con `DATABASE_URL` (propuesta, ver pregunta 8): sin
  auto-migración en `main.ts`, sin variables nuevas (ver pregunta 7). →
  R1, R3, R13
- **Esquema y cliente en `apps/api/src/db/`** (`schema.ts` con las tablas
  Drizzle, `client.ts` con la factoría sobre el `Pool` de `pg`): queda del
  lado infraestructura sin tocar `domain/` ni `application/`, así el test
  de arquitectura de #1 (R8) sigue verde. Sin repositorios ni casos de
  uso en #2: los puertos los definen los consumidores (#3 escribe raw, #6
  normaliza, #7 concilia). → R14
- **Cola cruda sin columnas extraídas** (propuesta): `tive_events_raw`
  guarda el JSON íntegro y la cola se opera con `(status, received_at)` +
  GIN en `payload`. Extraer `device_id`/`shipment_id` al insertar
  acoplaría #3 al parseo que es de #6; si #6 lo necesita, su migración
  añade columnas. → R4, R5, R11
- **Unicidad (`device_id`, `entry_time`) y (`alert_id`, `is_closed`)**
  (propuesta, ver pregunta 1): hace el upsert idempotente con
  `INSERT ... ON CONFLICT` y conserva apertura y cierre como filas
  distintas, que es lo que #6 necesita para abrir/marcar incidencias. →
  R6, R7
- **Sin tabla de envíos ni de dispositivos** (propuesta, ver pregunta 3):
  `shipment_id` es texto sin FK porque el maestro vive en Tive (ver
  [[../../docs/tive/api|api]] § Envíos). → R6, R7, R8
- **Incidencias con uuid y eventos en cascada; auditoría preparada**:
  `incidents.id` uuid para URLs públicas, `incident_events` con
  `ON DELETE CASCADE` y `actor_user_id` con `ON DELETE RESTRICT` para que
  #9/#10 registren quién hizo cada acción sin poder reescribir historia
  borrando usuarios. → R8
- **Roles como `CHECK` (`admin`, `monitorista`) con defecto
  `monitorista`** (ver #9): permisos detallados y hashing quedan en #9. →
  R9
- **Checkpoints como clave-valor** (`key` PK, `cursor_at`, `updated_at`,
  `note`): #7 define el formato de clave y mueve el cursor solo si la
  ronda terminó bien; aquí solo el contenedor. → R10
- **`raw jsonb` en readings/alerts** (propuesta): preserva los campos que
  #6 ignore por desconocidos y los que la referencia solo muestra como
  null o arrays vacíos, para mapearlos más tarde sin migraciones de datos
  (ver [[../../docs/tive/webhook|webhook]] § Dudas y pregunta 4). → R6,
  R7
- **Todo temporal en `timestamptz`** (ver [[../../docs/tive/webhook|webhook]]
  § Fechas y [[../../docs/tive/api|api]] § Fechas de la API): la base
  almacena UTC con zona; la tolerancia a formatos mezclados es lógica de
  #6, no del esquema. → R12
- **Estrategia de test**: unitarios sin BD (diario íntegro R2, manifiesto
  con drizzle fijado R13, ubicación de `src/db/` R14) + integración contra
  Postgres de Compose (R1 con base scratch derivada de `DATABASE_URL`,
  R3–R12), siguiendo la convención de `docs/conventions.md`
  (`*.integration.test.ts`, `pnpm test:integration` falla si no hay base).
  → todos

## Archivos afectados

- `apps/api/package.json` — añade `drizzle-orm` y `drizzle-kit` en
  versiones exactas + script `db:migrate`. Tooling. → R13
- `apps/api/drizzle/` — journal + migraciones SQL generadas. Migraciones.
  → R1, R2, R3
- `apps/api/drizzle.config.ts` (o similar) — configuración de
  `drizzle-kit` (esquema en `src/db/schema.ts`, salida en `drizzle/`).
  Tooling. → R2
- `apps/api/src/db/schema.ts` — tablas Drizzle (las 7). **infrastructure**.
  → R4–R12
- `apps/api/src/db/client.ts` — factoría del cliente Drizzle sobre `pg`.
  **infrastructure**. → R1, R14
- `apps/api/src/db/*.integration.test.ts` — tests R1, R3–R12 contra
  Postgres. Tests. → R1, R3–R12
- `tests/` o `apps/api` unitarios — tests R2, R13, R14 sin BD. Tests. →
  R2, R13, R14
- `docs/conventions.md` — tabla "Nombres de archivos": filas para
  esquema/migraciones Drizzle si la convención lo pide. Docs.

## Alternativas descartadas

- **SQL manual + runner propio (`node-pg-migrate`, scripts)**: más control,
  pero se pierde el esquema tipado que los consumidores (#6, #7) usarán; el
  stack ya fija Drizzle.
- **Prisma / Kysely**: fuera del stack declarado
  (`docs/architecture.md` fija Drizzle ORM); Prisma además exige su
  toolchain y binarios.
- **Auto-migrar en `main.ts` al arrancar**: escrituras sorpresa en el
  arranque y acoplamiento del deploy; se propone comando explícito
  (pregunta 8).
- **PK natural `alert_id` sola con el cierre sobrescribiendo la apertura**:
  cumple literalmente "únicas por alert_id" pero pierde la fase anterior y
  contradice el dedupe por `AlertId+IsClosed` de #6; se propone unicidad
  compuesta (pregunta 1).
- **Extraer `device_id`/`shipment_id`/`entry_time` en `tive_events_raw`**:
  obligaría a #3 a parsear antes de guardar (su requisito es guardar
  rápido y responder 200); la cola se opera con estado+fecha.
- **Tabla `shipments` local desde ya**: sin consumidor en #2; el maestro
  es Tive. Si #7/#11 la necesitan, la crean con su migración (pregunta 3).
- **Semillas en esta feature**: sin casos de uso todavía no hay datos con
  sentido; los fixtures viven en los tests de cada feature.
