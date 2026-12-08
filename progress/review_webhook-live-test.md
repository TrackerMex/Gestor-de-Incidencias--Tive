# review: webhook-live-test fase 1 (#4, TIV-1)

Fecha: 2026-12-08
Rama: `TIV-1-webhook-live-test` (HEAD revisado `8d29d06`, implementó Codex)
Revisor: independiente (no participó en la implementación). Sin cambios de código.
Veredicto: APROBADO (fase 1; R7–R12 quedan diferidos según la spec)

> Alcance: `specs/webhook-live-test/requirements.md` R1–R6 + «Respuestas del
> humano» (2026-12-08). R7–R12 deben figurar como `diferido` y así figuran.
> No se llamó a Tive real desde esta revisión salvo las lecturas ya hechas por
> el implementer; `./init.sh` completo no se corrió (indicación del leader).

## Tabla R-id → evidencia

| R-id | Evidencia verificada | Estado |
|---|---|---|
| R1 | `webhook-live-local.integration.test.ts::R1/R2` (1/1 en verde con base aislada, ejecutado por el revisor). Tres POST firmados al receptor local → 200, fila en `tive_events_raw` con `source='webhook'`, `receipt_id` y JSON idéntico (`isDeepStrictEqual`). `webhook:demo` verificado por el revisor contra API local en puerto 3791 con `TIVE_CLIENT_ID`/`TIVE_CLIENT_SECRET` vacíos: `tracker/alert/shipment → HTTP 200` y una incidencia `open` para `demo-device-a` (limpiada tras la comprobación). | Aprobado |
| R2 | Mismo integration test: POST sin firma y con cuerpo alterado → 401, conteo de filas intacto (3) y spool vacío. | Aprobado |
| R3 | `webhook-live-rest.test.ts::R3` (2 tests en verde, con transporte falso). `discoverTestAccount` usa `POST /authenticate` + `grant_type=client_credentials`, `GET /Accounts` sin `x-tive-account-id`, token solo en memoria; ambigüedad de cuentas Test → rechazo. El ID real vive solo en `.env`/`secrets/`, ambos ignorados por git. | Aprobado |
| R4 | `webhook-live-rest.test.ts::R4` (2 tests en verde). Lecturas con `x-tive-account-id`, Bearer, `redirect:'error'`, rango 24 h y `PageSize=5`. `docs/payloads/README.md` declara lo no verificado por falta de datos (envíos vacíos incluso con filtros Activo/Completado; sin detalle/telemetría/alertas de envío; alertas de dispositivo vacías), tal como la spec permite identificar. | Aprobado |
| R5 | `webhook-live-rest.test.ts::R5` (índice: secciones Origen local / Respuestas REST / Evidencias diferidas; los 7 JSON existen y parsean). `docs/payloads/local/*.json` ficticios; `rest/*.json` anonimizados. | Aprobado |
| R6 | `webhook-live-rest.test.ts::R6` en verde (claves de auth eliminadas, alias coherentes, nulos conservados). Comprobación propia del revisor sobre el git versionado: `TIVE_WEBHOOK_SECRET`, `TIVE_CLIENT_ID`, `TIVE_CLIENT_SECRET`, `TIVE_ACCOUNT_ID` del `.env` no aparecen en ningún archivo tracked; ningún `accountId` de `rest/*.json` coincide con el real; sin patrones `Bearer …`, firmas `t=…,v1=…` ni cabeceras sensibles. `.env` y `secrets/` están ignorados (`.gitignore:15` y `:28`). | Aprobado |
| R7–R12 | `traceability.md` los marca `diferido`/`diferido`, como exige la spec. Sin código ni evidencia de fase 2 en el commit. | Diferido (correcto) |

## Comprobaciones del revisor (ejecutadas, no heredadas)

- Transporte REST acotado (`webhook-live-rest.ts::makeReadOnlyTransport`): solo `POST /authenticate` y `GET` en rutas allowlist (`Accounts`, `Devices[/{id}[/alerts]]`, `Shipments[/{id}[/trackerData|alerts]]`), origen bloqueado a `api.tive.com`, presupuesto de 30 solicitudes, pacing 750 ms y una sola página por lectura (`next: null` al cliente). Los únicos `POST` fuera de Tive son al receptor local de loopback (`webhook-live-send.ts`, `webhook-live-local.ts`). Test de rechazo de `PUT …/status` en verde. Ninguna llamada a Tive real desde esta revisión.
- Tests de `apps/api/src/verification`: unitarios 8/8 y `webhook-live-local.integration.test.ts` 1/1 en verde con base scratch aislada (Docker Postgres del host, sin `compose down`).
- `traceability.md`: 0 filas `pendiente`; R7–R12 en `diferido`.
- `webhook:demo` (script `apps/api/package.json`): funciona contra API local en puerto libre ≠ 3000 con credenciales REST vacías; abre incidencia (verificada por SQL y eliminada después junto a sus filas `tive_events_raw`/`readings`/`alerts` de `demo-device-a`). Spool temporal en `/tmp`, eliminado.
- `git status` limpio salvo este informe; `secrets/` con `tive.md` fuera de git.

## Correcciones obligatorias

Ninguna bloqueante.

## Observaciones no bloqueantes (para el leader)

- `traceability.md` dice «Cambios locales sin commit por instrucción del leader» en R1–R6 aunque ya existe el commit `8d29d06`; conviene anotar el hash al integrar.
- El `h1` del índice de payloads y el rango de 24 h de `getDeviceAlerts` dependen de datos que hoy no existen; R4 queda parcial por falta de datos, no por código.
