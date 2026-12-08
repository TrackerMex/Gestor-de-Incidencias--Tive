---
feature: "webhook-live-test"
status: draft
tags: [harness, spec]
---

# Trazabilidad — [[webhook-live-test]]

Las rutas de los tests de esta tabla son relativas a `apps/api/src/verification/`. El leader anotará el hash tras integrar los cambios.

| Requisito | Test o evidencia verificable (archivo::nombre) | Commit (hash + mensaje) |
|---|---|---|
| R1 | `webhook-live-local.integration.test.ts` · HTTP local, tres firmas y filas verificadas · `webhook-live-send.test.ts` ejecuta el envío de demostración en [Origen local](../../docs/payloads/README.md#origen-local) | Cambios locales sin commit por instrucción del leader |
| R2 | `webhook-live-local.integration.test.ts` · dos controles 401 sin escrituras en [Origen local](../../docs/payloads/README.md#origen-local) | Cambios locales sin commit por instrucción del leader |
| R3 | `webhook-live-rest.test.ts` · «descubre Test por OAuth y GET sin cabecera de cuenta» · [Respuestas REST reales](../../docs/payloads/README.md#respuestas-rest-reales) | Cambios locales sin commit por instrucción del leader |
| R4 | `webhook-live-rest.test.ts` · «las lecturas de dispositivos llevan la cuenta, el token y un rango acotado» · [Lecturas reales y casos no verificados por falta de datos](../../docs/payloads/README.md#respuestas-rest-reales) | Cambios locales sin commit por instrucción del leader |
| R5 | `webhook-live-rest.test.ts` · «el índice separa ejemplos locales de respuestas REST y declara la fase diferida» · [Índice](../../docs/payloads/README.md) | Cambios locales sin commit por instrucción del leader |
| R6 | `webhook-live-rest.test.ts` · «elimina campos de autenticación y cambia todos los datos privados sin perder estructura» · [Revisión de muestras](../../docs/payloads/README.md#anonimización-y-reproducción) | Cambios locales sin commit por instrucción del leader |
| R7 | diferido | diferido |
| R8 | diferido | diferido |
| R9 | diferido | diferido |
| R10 | diferido | diferido |
| R11 | diferido | diferido |
| R12 | diferido | diferido |
