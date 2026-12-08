# Implementación de Omnisource en solo lectura

TIV-1 · Enmienda A1–A4 · 2026-12-08

| Requisito | Test | Evidencia |
| --- | --- | --- |
| A1 | `http-tive-api-client.test.ts` · «normaliza detalles REST reales anonimizados, fecha más reciente y fallback de trigger» | Toma tipo de los detalles y recurre al disparador y al DTO anterior. Compara los instantes válidos por fecha y conserva `accountId` e `isClosed`. |
| A2 | `http-tive-api-client.test.ts` · «normaliza accountName, measurementTime, battery e intervalo real sin perder campos previos» | Cubre cuentas, dispositivo, telemetría y envío. La espera `autoCompleteMinutesDelay` se traduce a las horas del DTO existente. |
| A3 | `tive-config.test.ts`, `http-tive-api-client.test.ts`, `operator-store.integration.test.ts` y `main.operations.boot.integration.test.ts` | Configuración por defecto desactivada. Bloquea el PUT antes del transporte. Atender, Resolver y observar persisten localmente. `syncStatus` y `sync.state` exponen `read_only`, sin trabajo ni próxima ejecución. Permanecen disponibles la consulta en vivo y las demás lecturas. |
| A4 | `main.operations.boot.integration.test.ts` · «el arranque en solo lectura concilia REST y muestra tipo, fecha y severidad del catálogo» | La API real arranca contra Postgres y un servidor REST falso. La conciliación importa una alerta en la forma observada y el listado HTTP del tablero presenta su fecha, tipo y severidad del catálogo. |

## Verificación contra Tive

Las consultas reales usaron exclusivamente `makeReadOnlyTransport`. Se verificaron las claves de cuenta, envío, tracker y dispositivo. Se encontró una alerta de envío activo en la muestra de las últimas 72 horas y se comprobó que el cliente extrae tipo, fecha, indicador de cierre y cuenta. Se registraron solo nombres de campos, tipos y estados HTTP. La prueba completa de arranque y persistencia se hizo con fixtures ficticios y el Postgres local.

## Alcance del modo solo lectura

La API mantiene OAuth para autenticar las lecturas. El cliente bloquea las mutaciones y la composición desactiva el consumidor del outbox. Las acciones locales no agregan trabajos. Si una transición local sustituye una acción previa de la misma incidencia, descarta sus trabajos pendientes para evitar que se envíen al volver a habilitar escrituras. Los trabajos previos de otras incidencias quedan pausados. No se realizaron PUT contra Tive.

El contrato de API acordado con el implementer web es `read_only`. Para iniciar una sesión local de lectura, usar la configuración privada de la cuenta y `TIVE_READ_ONLY=true pnpm --filter @tive/api start`. [Guía local](../docs/probar-en-local.md)

## Pruebas ejecutadas

- 177 tests unitarios de los módulos afectados. Todos pasaron.
- 24 tests de integración con Postgres local. Todos pasaron.
- `pnpm typecheck` del workspace y `git diff --check` pasaron. La verificación se limitó a los tests afectados.
- La implementación de este informe abarca API y documentación. La integración web se hizo en paralelo y tiene su propio informe.
