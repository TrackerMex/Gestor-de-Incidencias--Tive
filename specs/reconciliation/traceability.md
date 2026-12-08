---
feature: "reconciliation"
status: draft
tags: [harness, spec]
---

# Trazabilidad — [[reconciliation]]

| Requisito | Test (archivo::nombre) | Commit (hash + mensaje) |
|---|---|---|
| R1 | `apps/api/src/reconciliation/infrastructure/postgres-reconciliation-lock.integration.test.ts::R1: el candado exclusivo impide dos rondas simultáneas` + `apps/api/src/reconciliation/infrastructure/reconciliation-trigger.test.ts::R1: el trigger admite, rechaza por ocupación o por indisponibilidad` | C1 feat(reconciliation): candado exclusivo y puerta ReconciliationTrigger (R1) |
| R2 | `apps/api/src/reconciliation/application/run-reconciliation-round.test.ts::R2: la ronda lista activos (o el envío puntual) con ventana (checkpoint − solape)` | C3 feat(reconciliation): ronda, checkpoints por envío y apartados (R2,R3,R5) |
| R3 | `apps/api/src/reconciliation/application/run-reconciliation-round.test.ts::R3: consulta final y cierre de envíos completados` | C3 feat(reconciliation): ronda, checkpoints por envío y apartados (R2,R3,R5) |
| R4 | `apps/api/src/reconciliation/infrastructure/run-reconciliation-round.integration.test.ts::R4: la reconciliación no duplica lo del webhook y cierra sin tocar status` + `apps/api/src/reconciliation/application/run-reconciliation-round.test.ts::R4: normalización y ciclo de vida desde datos REST` | C4 feat(reconciliation): normalización sin duplicados e higiene de secretos (R4,R9) |
| R5 | `apps/api/src/reconciliation/application/run-reconciliation-round.test.ts::R5: conteo, checkpoint por envío y apartados` + `apps/api/src/reconciliation/infrastructure/drizzle-checkpoint-store.integration.test.ts::R5: DrizzleCheckpointStore avanza, falla, aparta y resume` | C3 feat(reconciliation): ronda, checkpoints por envío y apartados (R2,R3,R5) |
| R6 | `apps/api/src/config/reconciliation-config.test.ts::R6: loadReconciliationConfig lee las variables RECONCILIATION_*` + `apps/api/src/reconciliation/infrastructure/reconciliation-loop.test.ts::R6: el bucle programa rondas scheduled sin ráfaga inicial` | C2 feat(reconciliation): configuración RECONCILIATION_* y bucle automático (R6) |
| R7 | `apps/api/src/reconciliation/infrastructure/reconciliation.routes.test.ts::R7: POST /api/reconciliation/run y GET /api/reconciliation/status` + `apps/api/src/reconciliation/infrastructure/reconciliation-status.integration.test.ts::R7: estado y disparo manual integrados con Postgres` | C6 feat(reconciliation): disparo manual, estado y cableado en main/app (R7) |
| R8 | `apps/web/tests/reconciliation.spec.ts::R8: conciliación en administración` (oculta sin sesión/monitorista; métricas en hora de México; 202 + sondeo; 409) | C7 feat(web): vista Administración → Conciliación (R8) |
| R9 | `apps/api/src/architecture.test.ts::R8: domain y application no importan hono, pg ni infrastructure` + `apps/api/src/reconciliation/application/run-reconciliation-round.test.ts::R9: el resumen de ronda usa códigos y nunca mensajes con secretos` (#3 y #6 en verde) | C4 feat(reconciliation): normalización sin duplicados e higiene de secretos (R4,R9) |
| R10 | `apps/api/src/tive-api/infrastructure/http-tive-api-client.test.ts::R10: getDevice expone transmissionInterval en minutos u omite si ausente` + `apps/api/src/reconciliation/application/run-reconciliation-round.test.ts::R10: instantánea de envíos activos e intervalos por ronda` + `apps/api/src/reconciliation/infrastructure/drizzle-active-shipment-context-store.integration.test.ts::R10: el contexto de envíos activos se publica y relee por cuenta` | C3 (puerto `transmissionIntervalMinutes`) + C5 feat(reconciliation): instantánea de envíos activos para #8 (R10) |

Regla: el reviewer no aprueba si alguna fila queda "pendiente".
Convención de commit: `feat(<scope>): <desc> (R1,R2)`.
El implementer actualiza esta tabla tras cada commit; el reviewer la valida
al aprobar (ver [[../../docs/specs|specs]] y [[../../CHECKPOINTS|CHECKPOINTS]] C5).
