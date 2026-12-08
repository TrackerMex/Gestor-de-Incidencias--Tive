---
feature: "gap-detection"
status: draft
tags: [harness, spec]
---

# Trazabilidad — [[gap-detection]]

| Requisito | Test (archivo::nombre) | Commit (hash + mensaje) |
| --- | --- | --- |
| R1 | `apps/api/src/config/gap-config.test.ts::R1: loadGapConfig lee los umbrales GAP_*` | C1 feat(gap-detection): umbrales GAP_* configurables (R1) |
| R2 | `apps/api/src/gap-detection/infrastructure/drizzle-webhook-reception-store.integration.test.ts::R2: la marca de recepción ignora REST, proceso y medición` | C2 feat(gap-detection): marca de recepción del webhook (R2) |
| R3 | `apps/api/src/gap-detection/application/gap-detector.test.ts::R3: el arranque pide full/startup sin esperar el temporizador` | C3 feat(gap-detection): detector con episodios y antirrebote (R3,R4,R5,R6,R7,R8) |
| R4 | `apps/api/src/gap-detection/application/gap-detector.test.ts::R4: la alarma global usa recepción o inicio más temprano` | C3 feat(gap-detection): detector con episodios y antirrebote (R3,R4,R5,R6,R7,R8) |
| R5 | `apps/api/src/gap-detection/application/gap-detector.test.ts::R5: el hueco puntual usa intervalo, margen y lecturas posteriores` + `apps/api/src/gap-detection/infrastructure/drizzle-reading-probe.integration.test.ts::R5: la sonda lee la última medición posterior a la asociación` | C3 feat(gap-detection): detector con episodios y antirrebote (R3,R4,R5,R6,R7,R8) + C5 feat(web): ciclo, cableado e indicador público (R5,R10,R12) |
| R6 | `apps/api/src/gap-detection/application/gap-detector.test.ts::R6: admisión excluyente con alcance y motivo exactos` | C3 feat(gap-detection): detector con episodios y antirrebote (R3,R4,R5,R6,R7,R8) |
| R7 | `apps/api/src/gap-detection/application/gap-detector.test.ts::R7: como máximo una admisión por episodio con enfriamiento` | C3 feat(gap-detection): detector con episodios y antirrebote (R3,R4,R5,R6,R7,R8) |
| R8 | `apps/api/src/gap-detection/application/gap-detector.test.ts::R8: el contexto faltante, caduco o erróneo suprime sin perder episodios` | C3 feat(gap-detection): detector con episodios y antirrebote (R3,R4,R5,R6,R7,R8) |
| R9 | `apps/api/src/gap-detection/application/get-webhook-status.use-case.test.ts::R9: GetWebhookStatus serializa la vista sin exponer internos` + `apps/api/src/gap-detection/infrastructure/webhook-status.routes.test.ts::R9: el estado público responde sin sesión` | C4 feat(gap-detection): estado público y observabilidad (R9,R11) |
| R10 | `apps/web/src/lib/webhook-status-view.test.ts::R10: el indicador muestra estado, edad y tono` + `apps/web/tests/gap-webhook.spec.ts::R10: indicador del webhook en la cabecera` | C5 feat(web): ciclo, cableado e indicador público (R5,R10,R12) |
| R11 | `apps/api/src/gap-detection/infrastructure/in-memory-gap-metrics.test.ts::R11: la observabilidad solo usa campos acotados` | C4 feat(gap-detection): estado público y observabilidad (R9,R11) |
| R12 | `apps/api/src/gap-detection/infrastructure/gap-detector-loop.test.ts::R12: el bucle evalúa al arrancar sin solapar ni esperar tiempo real` | C5 feat(web): ciclo, cableado e indicador público (R5,R10,R12) |

Actualizar cada fila tras el commit que cumple su requisito. Ver [[../../docs/specs|specs]] y [[../../CHECKPOINTS|CHECKPOINTS]] C5.
