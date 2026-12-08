---
feature: "webhook-live-test"
status: approved
tags: [harness, spec]
---

# Requisitos — [[webhook-live-test]]

TIV-1 (#4). La primera fase se ejecuta desde el entorno local. Completarla deja evidencia de la validación local y de las lecturas REST reales. El cierre de #4 requiere también la aceptación de la fase diferida. [Criterios de aceptación de #4](../../feature_list.json) · [Diseño](design.md)

El humano confirma que en Tive existe el webhook **Gestor de Incidencias - Prueba HTTPS**, con destino `POST https://tive-test.trackersystem.tech/api/webhooks/tive`, tipo `application/json`, todas las alertas y las cuentas Omnisource, Test y Kensa Logistics. Confirma también que el entorno ya contiene la clave del webhook en `TIVE_WEBHOOK_SECRET` y las credenciales OAuth en `TIVE_CLIENT_ID` y `TIVE_CLIENT_SECRET`. El Account ID sigue pendiente de confirmación.

## Fase 1 — Prueba local

- **R1**: WHEN se ejecuta en local el receptor de #3 con `TIVE_WEBHOOK_SECRET` y se envían ejemplos de tracker, envío y alerta a `POST /webhooks/tive`, firmados localmente con la clave real y sus bytes originales, THE SYSTEM SHALL responder `200` por cada ejemplo y permitir comprobar una fila en `tive_events_raw` con `source = 'webhook'`, su `receipt_id` y el JSON esperado. La evidencia identificará el origen local de los tres envíos. [Receptor #3](../webhook-receiver/requirements.md) · [Firma](../../docs/tive/webhook.md#firma-x-tive-signature)
- **R2**: IF la firma del ejemplo local se omite o el cuerpo se modifica después de firmarlo, THEN THE SYSTEM SHALL responder `401` sin crear una fila ni un archivo de respaldo por esa solicitud. Se comprobarán ambos casos con el mismo receptor que aceptó las firmas válidas de R1. [Firma](../../docs/tive/webhook.md#firma-x-tive-signature) · [Receptor #3](../webhook-receiver/requirements.md)
- **R3**: WHEN se ejecuta desde local el cliente de #5 con las credenciales OAuth ya provisionadas y el `TIVE_ACCOUNT_ID` confirmado, THE SYSTEM SHALL autenticarse en la API pública v3 de Tive con `POST /authenticate` y `grant_type=client_credentials` y utilizar el token Bearer obtenido para completar una lectura real de la cuenta autorizada. La evidencia indicará resultado y código HTTP sin valores de credenciales ni del token. [Autenticación y cuenta](../../docs/tive/api.md#autenticación-y-cuenta) · [Cliente #5](../tive-api-client/requirements.md)
- **R4**: WHEN la cuenta autorizada contiene un dispositivo, envío y alerta habilitados para la prueba, THE SYSTEM SHALL consultar con #5 el dispositivo, el envío con telemetría y el listado de alertas correspondiente, usando `x-tive-account-id`. Por lectura se registrarán ruta parametrizada, código HTTP y claves, tipos y fechas observados, dentro del presupuesto de solicitudes de la cuenta. Si falta un caso de prueba, quedará identificado como no verificado. [Envíos, trackers y alertas](../../docs/tive/api.md#envíos) · [Límites](../../docs/tive/api.md#rate-limits)
- **R5**: WHEN termina la ejecución local, THE SYSTEM SHALL dejar en `docs/payloads/` un índice de procedencia, ejemplos de webhook identificados como generados o firmados localmente según corresponda, y muestras anonimizadas de las respuestas REST reales obtenidas. El índice distinguirá qué comprobaciones pasaron y cuáles necesitan una entrega originada por Tive. [Estructuras del webhook](https://developers.tive.com/docs/data-structures) · [Dudas REST](../../docs/tive/api.md#dudas-a-confirmar-con-payloads-reales-feature-4)
- **R6**: WHEN se publica evidencia de cualquiera de las fases, THE SYSTEM SHALL incluir solo derivados anonimizados, con los nombres de campo, tipos, estructura y distinción entre nulo y ausente conservados. Los datos operativos y personales se sustituirán de forma coherente entre muestras. Una revisión contra el original privado comprobará que el repositorio, el informe y los logs de prueba carecen de claves, tokens, valores de firma y datos sin anonimizar. [Convenciones](../../docs/conventions.md) · [Firma](../../docs/tive/webhook.md#firma-x-tive-signature)

## Fase 2 — Prueba pública (diferida)

- **R7**: WHEN se autoriza el despliegue en el VPS y se publica su DNS, THE SYSTEM SHALL servir `tive-test.trackersystem.tech` por HTTPS con un certificado vigente, cadena completa y nombre válido para ese host, verificables desde fuera del VPS con validación TLS normal. [HTTPS de Tive](../../docs/tive/webhook.md#ip-de-origen-y-https) · [HTTPS automático de Caddy](https://caddyserver.com/docs/automatic-https) **Diferido.**
- **R8**: WHEN el proxy público recibe `POST /api/webhooks/tive`, THE SYSTEM SHALL reenviar internamente a `POST /webhooks/tive` sin redirección y preservando el cuerpo y `x-tive-signature`. Un control sin firma deberá recibir el `401` del receptor. Un control firmado como en R1 deberá recibir `200` y constar en Postgres. El puerto de la aplicación, Postgres y las demás rutas de la aplicación quedarán fuera de esa exposición pública. [Montaje en #3](../../apps/api/src/app.ts) · [Firma](https://developers.tive.com/docs/webhook-signatures) **Diferido.**
- **R9**: WHEN un administrador ejecuta **Run Test** en el webhook configurado de Tive, THE SYSTEM SHALL responder `200`, visible en el modal de Tive, con evidencia correlacionada de firma aceptada por #3 y fila persistida en Postgres. El índice registrará el resultado como prueba de plataforma. [Debugging Webhooks](https://developers.tive.com/docs/debugging-webhooks) · [Firma](../../docs/tive/webhook.md#firma-x-tive-signature) **Diferido.**
- **R10**: WHEN Tive emite eventos de tracker sin envío, tracker vinculado a un envío activo y alerta en la cuenta de prueba, THE SYSTEM SHALL aceptar con firma válida y `200` al menos una entrega distinta de cada flujo y permitir verificar su fila en `tive_events_raw`. Cada caso se identificará por el contexto controlado de la prueba. El `Run Test` y una misma medición entregada una sola vez deberán quedar fuera del conteo de los tres casos. [Flujos de Tive](../../docs/tive/webhook.md#flujos-y-suscripción) · [Recent Requests](https://developers.tive.com/docs/debugging-webhooks) **Diferido.**
- **R11**: WHEN se verifican las tres entregas de R10, THE SYSTEM SHALL publicar en `docs/payloads/` un derivado anonimizado de cada flujo, separado de los ejemplos locales y de las respuestas REST. Cada muestra tendrá una ficha que indique la procedencia, el `200`, el resultado de la firma y de la persistencia, y las diferencias observadas frente a la referencia. [Estructuras](https://developers.tive.com/docs/data-structures) · [Dudas del webhook](../../docs/tive/webhook.md#dudas-a-confirmar-con-payloads-reales-feature-4) **Diferido.**
- **R12**: WHEN se dispone de una alerta de envío capturada en R10 y se localiza la misma alerta por cuenta, dispositivo, tipo y ventana temporal en el GET de alertas de #5, THE SYSTEM SHALL registrar si `Alert.AlertId` coincide con el identificador REST y qué identificador del envío funcionó en la ruta. Si no se puede identificar el mismo evento con evidencia suficiente, el resultado quedará como no verificado. La aceptación del identificador en el PUT se registrará como una comprobación separada. [Dudas REST](../../docs/tive/api.md#dudas-a-confirmar-con-payloads-reales-feature-4) · [Get Shipment Alerts](https://developers.tive.com/reference/get_public-v3-shipments-shipmentid-alerts) **Diferido.**

## Fuera de alcance

- Cambios al contrato de #3, al esquema de #2, al cliente #5, a la normalización o a la conciliación. Las diferencias observadas se documentan para las features responsables.
- Cambios de estado en alertas de operación y pruebas de fallos contra el webhook que recibe tráfico de otras cuentas. Un PUT de comprobación queda pendiente de autorización específica sobre una alerta descartable.
- Despliegue público, cambios de DNS y cambios de suscripción en Tive durante la fase local. Un túnel temporal necesita una decisión aparte.

## Preguntas abiertas

1. **Account ID.** ¿Cuál es el ID numérico de la cuenta Test autorizada para las lecturas REST y qué dispositivo, envío y alerta se pueden consultar? Propuesta: confirmarlo en la plataforma o identificarlo con `GET /Accounts` en una sesión OAuth privada. Configurar únicamente ese ID en `TIVE_ACCOUNT_ID` para el ejercicio con #5. [Autenticación y cuenta](../../docs/tive/api.md#autenticación-y-cuenta)
2. **Recepción real mediante túnel en fase 1.** ¿Se autoriza un túnel HTTPS temporal hacia el receptor local y un webhook de prueba limitado a la cuenta Test? Propuesta: completar primero las comprobaciones de bucle local y REST. Usar un túnel acotado si interesa adelantar capturas reales, con URL estable durante la sesión, cierre al terminar y sin cambiar el webhook multi-cuenta. Las capturas obtenidas por ese medio se identificarán como tales. La prueba en el dominio definitivo sigue diferida.
3. **VPS y acceso SSH (fase 2).** ¿Qué servidor se utilizará, quién concede el acceso y qué proxy ocupa actualmente los puertos públicos? Propuesta: integrar el host en el proxy HTTPS existente. Si no hay uno, usar Caddy con ACME.
4. **DNS (fase 2).** ¿Quién administra `trackersystem.tech` y puede confirmar o actualizar el destino de `tive-test.trackersystem.tech`? Propuesta: apuntar al ingreso aprobado del VPS y publicar `AAAA` solo si la ruta IPv6 está operativa.
5. **Permisos y equipo de prueba (fase 2).** ¿Quién puede ejecutar Run Test y habilitar tracker y envío, y qué equipo y alerta descartable de Test se autorizan? Propuesta: mantener el webhook existente y efectuar las activaciones de los flujos con alcance Test. Confirmar previamente si se puede aislar ese alcance sin ampliar la suscripción de Omnisource o Kensa Logistics.

## Respuestas del humano (2026-12-08)

1. **Account ID:** que lo descubra la aplicación en local con `GET /Accounts` usando el Client ID/Secret y use la cuenta «Test». El ID se guarda solo en `.env` (y `secrets/tive.md`), nunca en git.
2. **Túnel en fase 1:** no por ahora. La fase 1 se limita al bucle local firmado y a las lecturas REST reales; los eventos reales de Tive llegan en la fase 2.
3. **VPS, DNS y permisos (preguntas 3–5):** se resuelven antes de la fase 2; la fase 1 no depende de ellas.
4. **Orden:** primero todo en local; el despliegue en `tive-test.trackersystem.tech` va después.

## Aprobación

- [x] Aprobado por humano (fecha: 2026-12-08)
