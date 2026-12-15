# Tive · Gestor de Incidencias — Status

**Última actualización**: 2026-12-15
**Features completadas**: 25/30 (`feature_list.json`)
**Pendientes**: 2 (#26 y #30) · **in_progress**: 0 · **spec_ready**: 3 (#4, #22 y #27)
**En producción**: no

---

## Qué es este proyecto

Gestor de incidencias para los trackers de [Tive](https://developers.tive.com/docs). Recibe en tiempo real
las lecturas y alertas de los dispositivos por **webhook**, las guarda en Postgres y las convierte en
**incidencias** que el equipo de monitoreo atiende desde un tablero web. La **API REST** de Tive se usa para
recuperar lo que el webhook no entregue, traer contexto y devolver el estado de las alertas a Tive.

---

## Cómo arrancar

```bash
./init.sh                 # verifica entorno, harness, install, tests y typecheck
./init.sh --harness-only  # solo coherencia del harness (lo corre el hook al abrir Claude Code)
```

Requisitos locales: Node 26 y pnpm 12 (`pnpm runtime set node lts --global`), Docker y
graphify (`uv tool install graphifyy`). Los comandos del stack se agregan con la feature #1.

---

## Cómo trabajamos (Harness SDD)

```
pending ──► spec_ready ──► in_progress ──► done
          spec_author +    implementer     reviewer
          aprobación       (TDD por R-id)  (CHECKPOINTS C1–C7)
          humana
```

- Ninguna feature se implementa sin `specs/<feature>/requirements.md` aprobada por un humano.
- Una sola feature `in_progress` a la vez.
- Cada test nombra su requisito (`R1: ...`) y `traceability.md` liga requisito → test → commit.
- Commits: `feat(<scope>): <desc> (R1,R2)`.
- **graphify** mantiene un grafo del código en `graphify-out/` (se regenera con los git hooks);
  los agentes lo consultan antes de leer archivos.

### Sincronización con el Tablero IA

Cada feature está ligada a una issue del proyecto **Tive (TIV)** del Tablero IA (campo `issue` en
`feature_list.json`). Equivalencia de estados:

| Harness | Tablero IA |
|---|---|
| `pending` | Backlog |
| `spec_ready` (spec aprobada) | Por hacer |
| `in_progress` | En curso |
| implementer terminó, reviewer revisando | En revisión |
| `done` | Hecho |

---

## Planeación (roadmap)

| # | Feature | Issue | Prioridad | Estado | Qué entrega |
|---|---|---|---|---|---|
| 1 | `project-foundation` | TIV-11 | P1 | ✅ done | Monorepo pnpm, Hono con Clean Architecture, Postgres en Docker, tests y typecheck en `init.sh` |
| 2 | `data-model` | TIV-2 | P1 | ✅ done | Esquema Drizzle + migraciones: eventos crudos, lecturas, alertas, incidencias, usuarios, checkpoints |
| 3 | `webhook-receiver` | TIV-3 | P1 | ✅ done | `POST /webhooks/tive` con firma, guardado antes del 200 y respaldo en disco |
| 4 | `webhook-live-test` | TIV-1 | P1 | spec_ready | Prueba con Tive real por HTTPS y payloads reales documentados |
| 5 | `tive-api-client` | TIV-5 | P2 | ✅ done | Cliente de la API: token, paginación, límite 100 req/min |
| 6 | `event-worker` | TIV-4 | P2 | ✅ done | Normaliza eventos a lecturas/alertas y abre/cierra incidencias |
| 7 | `reconciliation` | TIV-6 | P2 | ✅ done | Recupera por API lo que el webhook no entregó |
| 8 | `gap-detection` | TIV-7 | P3 | ✅ done | Dispara la conciliación ante caídas o silencios |
| 9 | `auth-roles` | TIV-8 | P2 | ✅ done | Login solo para acciones con la API; roles admin y monitorista |
| 10 | `alert-status-sync` | TIV-9 | P3 | ✅ done | Devuelve a Tive el estado de las alertas; observaciones solo en nuestro sistema |
| 11 | `web-dashboard` | TIV-10 | P2 | ✅ done | Tablero Svelte: incidencias, mapa, gráficas, tiempo real |
| 12 | `alert-catalog` | TIV-12 | P2 | ✅ done | Catálogo editable de severidad y protocolo por tipo de alerta |
| 13 | `audible-alerts` | TIV-13 | P2 | ✅ done | Aviso por voz y sonido al llegar una incidencia, con bitácora |
| 14 | `dashboard-filters` | TIV-14 | P3 | ✅ done | Filtros, búsqueda, KPIs y exportación a Excel |
| 15 | `analytics` | TIV-15 | P3 | ✅ done | Analítica: por tipo, por hora, severidad, top 10 y reincidentes |
| 16 | `ui-console` | TIV-16 | P1 | ✅ done | Front según la maqueta (1): consola, cabecera, pie, tipografía, tema y atajos |
| 17 | `ui-extensions` | TIV-17 | P2 | ✅ done | Front según la maqueta (2): Modo muro, Cierre guiado y móvil |
| 18 | `audit-and-tive-live` | TIV-18 | P2 | ✅ done | Auditoría en Administración y «Consultar en Tive» en vivo (API + front) |
| 19 | `prototype-extras` | TIV-19 | P2 | ✅ done | Extras del prototipo: KPIs de dispositivos, franja de alarma, probar/elegir voz, selección automática y sonidos por tipo |
| 20 | `ui-redesign` | TIV-20 | P1 | ✅ done | Rediseño de todas las pantallas: claro, con todos los datos, responsivo 360–1920 px y sin aspecto de plantilla |
| 21 | `console-triage-fixes` | TIV-21 | P1 | ✅ done | Corrige 3 bugs de la consola: «Más antigua sin atender» muestra la más reciente, el SSE borra los pasos del protocolo marcados y la fila seleccionada no se marca |
| 22 | `design-system` | TIV-22 | P2 | spec_ready | Ordena el design system sin cambiar el aspecto: regresión visual, tokens en capas con puente `@theme`, adopción de tokens, componentes base y reglas |
| 23 | `alias-and-format` | TIV-23 | P2 | ✅ done | Alias `@/` en web y API (con hook de resolución para Node) y formateo con Oxfmt en el estilo actual, con check en `init.sh` |
| 24 | `tive-location-mapping` | TIV-24 | P1 | done | La ubicación no carga: corrige la traducción de la ubicación anidada de la API REST de Tive (lecturas y «Consultar en Tive») y recupera las lecturas guardadas sin ubicación |
| 25 | `ui-dashboard-redesign` | TIV-25 | P1 | ✅ done | Tablero en dos temas con identidad de Tracker México GPS, paginación y filtros que conservan la incidencia abierta |
| 26 | `context-panel-live-refresh` | TIV-26 | P1 | pending | El panel de contexto deja de recargar y recrear el mapa con cada señal de tiempo real, sin «Cargando mapa…» y sin que crezca la memoria |
| 27 | `elevenlabs-unit-voice` | TIV-27 | P2 | spec_ready | Cada incidencia nueva del webhook se anuncia con voz de ElevenLabs diciendo la unidad (DeviceName de Tive), severidad y tipo; si ElevenLabs falla, la voz del navegador |
| 28 | `tive-alert-presets` | TIV-28 | P1 | ✅ done | Auditoría de presets de Tive y cobertura por cuenta, dispositivo y tramo |
| 29 | `tive-alert-supervision` | TIV-29 | P1 | ✅ done | Supervisión de alertas de Tive en Administración |

Fases: **1–4** recibir datos reales de forma confiable · **5–8** no perder nada y procesarlo ·
**9–11** que el equipo opere las incidencias.

---

## Decisiones tomadas

| Tema | Decisión |
|---|---|
| Ingesta | Webhook como fuente principal + API para contexto, conciliación y escritura |
| Backend | Node 26 LTS + Hono + Drizzle ORM (código portable, sin APIs exclusivas de Node) |
| Base de datos | PostgreSQL 18; `tive_events_raw` funciona como cola (sin servicio de colas aparte) |
| Front | Svelte 5 + Vite + TypeScript + Tailwind CSS; Leaflet y uPlot |
| Paquetes | pnpm 12 para todo (descartados Bun y pnpr por ahora) |
| Despliegue | VPS propio, proxy HTTPS (Caddy o Nginx), receptor como proceso aparte |
| Acceso | Tablero público; login solo para acciones que usan la API de Tive |
| Roles | admin y monitorista |
| Proceso | Harness SDD + graphify |

## Decisiones de producto (2026-12-07)

Ver también `progress/analisis_prototipo.md` (prototipo previo sobre Wialon).

| Tema | Decisión |
|---|---|
| Prototipo | Este gestor sustituye y mejora el prototipo; no se integra Wialon |
| Tablero público | Todo lo que llega por webhook se ve sin sesión; lo que usa la API de Tive exige sesión (enmienda pendiente de #11) |
| Roles | Monitorista: estado, observaciones, consulta en vivo y exportar. Admin: además, conciliación manual y usuarios |
| Cierre del sensor | Solo fija `closed_at`; la incidencia la resuelve una persona («Abierta · condición cerrada») |
| Comentarios | Solo en nuestro sistema; no se comenta en Tive |
| Severidad | Catálogo editable por el admin (#12); se usaría la de Tive si la #4 muestra que existe |
| Voz | Aviso por voz y sonido al llegar una incidencia (#13) |
| Hora | El tablero muestra la hora de México |
| Excel | Lo exportan monitorista y admin (#14) |
| Auditoría y mapas | Tabla `audit_log`; teselas de OpenStreetMap con atribución |

## Pendiente de decidir

- [ ] Permisos exactos de cada rol (admin vs monitorista) → necesario para la spec de `auth-roles`.
- [ ] VPS: sistema operativo, si tiene Docker, dominio o subdominio para la URL del webhook → necesario para `webhook-live-test`.
- [ ] Feature de despliegue en el VPS (aún no está en `feature_list.json`).
- [ ] Credenciales de Tive: acceso admin para crear el webhook, su `secretKey` y credenciales de API.

---

## Estado actual

#30 [Modo muro de llegadas y salidas](specs/modo-muro-tablero/requirements.md) en borrador con webhook principal y respaldo REST por tramo. Faltan muestras reales de #4, decisiones de producto y aprobación humana.

#28 completada en la rama de trabajo. La [auditoría de solo lectura](docs/tive/auditoria-presets.md) permite consultar presets, asignaciones y alertas por cuenta. La auditoría real se ejecutó con OAuth. Los informes se conservan fuera del repositorio.

#29 completada en la rama de trabajo. La interfaz y los avisos de voz muestran los tipos de alerta en español. La [guía de supervisión](docs/tive/supervision.md) describe cómo revisar presets, cobertura y posibles duplicados por cuenta desde Administración.

#1 `project-foundation` terminada (2026-12-07): monorepo pnpm (Node 26, pnpm 12), `apps/api` con Hono y
Clean Architecture, `GET /health` (200/503 con timeout `HEALTH_DB_TIMEOUT_MS`), Postgres 18 en Docker
Compose y `./init.sh` en verde con install, `pnpm test`, `pnpm test:integration` y typecheck reales.
#2 `data-model` terminada (2026-12-07): esquema Drizzle con 7 tablas y migraciones versionadas en
`apps/api/src/db/`, `receipt_id` único en `tive_events_raw`. #3 `webhook-receiver` terminada: `POST /webhooks/tive` con firma HMAC
canónica, guardado antes del `200`, respaldo privado en disco (`INGESTION_SPOOL_DIR`, obligatorio con
la ingesta habilitada) con reinyección idempotente, `413` por encima de 1 MiB y logs sin datos sensibles. #5 `tive-api-client` terminada: cliente de la API v3
con token compartido, paginación, límite de 100 req/min, reintentos y PUT de estado de alertas. #6 `event-worker` terminada:
normaliza los eventos crudos a lecturas y alertas sin duplicar y abre incidencias; el cierre del sensor
solo marca `closed_at` (decisión H1). #9 `auth-roles` terminada: login con cookie firmada, roles
monitorista y admin, contraseñas con scrypt y tabla `audit_log`. #11 `web-dashboard` terminada: SPA Svelte con lista,
detalle, mapa OSM, telemetría y actualización en vivo por SSE; pública para los datos del webhook y con horas de México. #12 `alert-catalog` terminada: catálogo de severidad, protocolo y meta
por tipo de alerta, editable solo por el admin y visible en la cola, el detalle y Administración. #15 `analytics` terminada: analítica pública por tipo, hora, severidad, top 10, reincidentes y atención. #14 `dashboard-filters` terminada: filtros, búsqueda, KPIs y exportación a Excel auditada; severidad en SQL en `alert-catalog`. #8 `gap-detection` terminada: dispara la conciliación al arrancar, ante silencio del webhook o un dispositivo callado, y muestra el estado del webhook en la cabecera. #13 `audible-alerts` terminada: aviso por voz y sonido de cada incidencia nueva, con bitácora; regla única de simulación en `apps/api/src/simulation/`. #7 `reconciliation` terminada:
recupera por la API lo que el webhook no entregó, sin duplicar, con un candado exclusivo y la vista de Administración. #10 `alert-status-sync` terminada:
Atender y Resolver se sincronizan con Tive mediante un outbox con reintentos; resolución guiada; observaciones solo locales. La referencia de Tive vive en `docs/tive/` (webhook y API v3). Specs aprobadas (2026-12-07, tras una
revisión cruzada en `progress/spec_crosscheck_2_3_5.md`): #2 `data-model`, #3 `webhook-receiver` y
#5 `tive-api-client`. El recuento vigente figura al inicio de este documento.

#25 `ui-dashboard-redesign` completada el 2026-12-15. La cola conserva página y sección al abrir una incidencia. Las respuestas tardías respetan la selección más reciente. La [referencia visual](specs/ui-dashboard-redesign/requirements.md) cubre ambos temas con los colores de Tracker México GPS. El usuario aprobó las 164 capturas.

---

## Última sesión

**2026-12-15** — #30. La suscripción coincide con el destino HTTPS de #4. No hay entregas originales locales. La parada coincide con la API y su firma se validó localmente. El primer intento devolvió 403 por cuenta no autorizada. El receptor del VPS admite solo la cuenta de prueba y el evento pertenece a la operativa. Falta validar llegadas y salidas.

**2026-12-15** — El usuario eligió el enfoque híbrido para #30. El borrador R1–R23 propone reutilizar la conciliación de #7 y mostrar una fila por movimiento. Queda validar los webhooks con #4 y resolver las decisiones de la especificación antes de la aprobación humana.

**2026-12-15** — TIV-29 permite buscar por nombre en español o código de Tive en Presets y Posibles duplicados.

**2026-12-15** — Se incorporó el plan a #30 con ocho criterios y 17 requisitos. En 76 viajes se revisaron 335 alertas REST con 20 llegadas y ninguna salida. En la revisión posterior, ninguno de los 378 equipos ni de los 123 tramos referenciaba el preset de salida. Dos webhooks estaban habilitados para alertas. Falta validar ambos sentidos en los webhooks de #4.

**2026-12-15** — TIV-29 completada y [aprobada en revisión independiente](progress/review_tive-alert-supervision.md) sobre `8b2cc73`. Dos ejecuciones de 1.169 pruebas en verde. La rama local incluye la fase 1. Queda la revisión visual del usuario y decidir la integración en main.

**2026-12-15** — La auditoría real de #28 motivó la [propuesta de supervisión](progress/explore_tive-alert-supervision.md) de #29. El usuario aprobó los doce requisitos.

**2026-12-15** — TIV-28 fase 1 aprobada en [revisión independiente](progress/review_tive-alert-presets.md). Dos ejecuciones completas pasaron 1.134 pruebas cada una. La consulta posterior encontró los diez nombres en una de las cuentas accesibles.

**2026-12-15** — El usuario eligió comenzar #28 con una auditoría de solo lectura antes del selector de Administración, la detección híbrida y la gestión de presets. El usuario aprobó la especificación de la fase 1.

**2026-12-15** — Cierre de TIV-25 tras la [revisión independiente](progress/review_ui-dashboard-redesign-fase-4.md) (`96c203d`). Se comprobó la corrección de navegación y se verificaron la compilación, las pruebas de navegador e integración, el formato y los tipos.

La planificación del 11 de diciembre situaba #27 después de #25. El 15 de diciembre el usuario priorizó el análisis de #28. La [propuesta de ajuste para #22](specs/ui-dashboard-redesign/ajuste-propuesto-22.md) requiere aprobación antes de iniciar esa tarea. Queda por priorizar #26 respecto de #22. La fase 2 de #4 sigue esperando VPS, DNS y permisos.

---

## Stack

Backend: Node 26 + Hono + Drizzle ORM · Base de datos: PostgreSQL 18 · Front: Svelte 5 + Vite +
TypeScript + Tailwind · Paquetes: pnpm 12 (workspaces) · Infra: Docker Compose, VPS propio ·
Herramientas: Harness SDD, graphify.
