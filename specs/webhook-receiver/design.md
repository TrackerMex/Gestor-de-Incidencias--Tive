---
feature: "webhook-receiver"
status: draft
tags: [harness, spec]
---

# Diseño — [[webhook-receiver]]

> Contrato en [[requirements]]. Capas en [[../../docs/architecture|architecture]].

## Decisiones técnicas

- **Autenticación en el borde (R1–R3, R5).** La ruta Hono lee el cuerpo una vez y entrega los bytes originales al verificador HMAC local. Compara el digest decodificado mediante una operación de tiempo constante después de validar su longitud y formato. Valida JSON UTF-8 después de autenticar y conserva también el texto original para el adaptador de persistencia. La ruta deshabilitada por falta de secreto responde sin leer el cuerpo. [[../../docs/tive/webhook#Firma `x-tive-signature`|Firma de Tive]]
- **Persistencia primero (R4, R6, R8, R9).** El caso de uso asigna un ID interno a la recepción autenticada antes de cualquier intento de escritura. Invoca el puerto de almacenamiento primario con ese ID y el texto original. El adaptador de Postgres parametriza el JSON para que llegue a `jsonb` sin pasar por una reserialización que pueda redondear números. El plazo de escritura incluye la espera de conexión y la consulta. Ante un fallo o resultado incierto, el caso de uso emplea el mismo ID en el respaldo. Solo emite confirmación tras la confirmación de uno de los dos destinos. Un resultado incierto de Postgres puede corresponder a una escritura confirmada en el servidor. Por eso ambos caminos usan la misma clave.
- **Respaldo local durable (R6–R8).** Un archivo por recepción en un directorio privado. Define un formato interno con ID y cuerpo original y excluye encabezados y secretos. Escribe en un temporal del mismo directorio, sincroniza el contenido, cierra el archivo, publica con renombrado atómico y sincroniza el directorio antes de confirmar. El recuperador solo lee archivos publicados. Mantener el directorio en un volumen persistente y con permisos limitados al proceso.
- **Reinyección (R7–R8).** La raíz de composición inicia un ciclo al arrancar y programa el siguiente al concluir el anterior. El recuperador recorre entradas pendientes, usa el mismo puerto primario y retira cada archivo solo tras confirmar su fila o constatar que ya existe por ese ID. Si se interrumpe entre confirmar y retirar, la restricción única de #2 permite repetir el intento. Ante datos de respaldo ilegibles o rechazo permanente de una entrada, la conserva para revisión, registra solo la categoría y permite avanzar con las demás. Al cerrar el proceso se deja de programar trabajo, se finaliza el ciclo activo y después se cierran los recursos de almacenamiento.
- **Integración con la base de la API (R3, R10).** `createApp(deps)` monta la ruta de ingesta junto a la de salud. `main.ts` compone los puertos y gestiona el ciclo de recuperación. La configuración se lee desde `config.ts`, manteniendo `DATABASE_URL` y el timeout de salud independientes de la ingesta. Propuestas de configuración para la implementación en [[requirements#Preguntas abiertas]]. Documentar en `.env.example` y en la tabla de variables de [[../../docs/conventions|conventions]] cualquier variable nueva que se adopte.
- **Respuestas y registro (R2–R6, R9–R10).** El borde traduce resultados internos a `200`, `400`, `401`, `503` por configuración ausente o `500` si falla la persistencia. Usar respuestas sin cuerpo o con un mensaje fijo según el resultado. Si el puerto de registro recibe un fallo, se registra una categoría controlada y opcionalmente el ID interno. El evento y la excepción original permanecen fuera del mensaje.

## Archivos afectados

| Ubicación prevista | Responsabilidad |
| --- | --- |
| `apps/api/src/ingestion/domain/` | Tipo de recepción y contratos de los puertos de persistencia primaria, respaldo y registro. Identificación interna de una entrega. |
| `apps/api/src/ingestion/application/` | Casos de uso de guardar una recepción y recuperar pendientes. Dependen solo de los contratos internos. |
| `apps/api/src/ingestion/infrastructure/` | Ruta Hono, verificación criptográfica, adaptador Postgres/Drizzle sobre el esquema de #2, respaldo de filesystem, programación del recuperador y adaptador de registro. |
| `apps/api/src/app.ts` y `apps/api/src/main.ts` | Montaje de rutas y composición explícita. Cierre de recursos junto al cierre que ya existe para salud. |
| `apps/api/src/config/config.ts`, `.env.example` y `docs/conventions.md` | Configuración de ingesta validada y documentada al implementar. |
| Tests `*.test.ts` y `*.integration.test.ts` junto a los componentes afectados | `node:test`, pruebas HTTP con `createApp(...).request()`, adaptadores falsos para fallos deterministas e integración con la tabla de #2 y disco real. Conservar la cobertura de `GET /health` y aplicar la comprobación existente de dependencias de capas al módulo nuevo. |

## Alternativas descartadas

- Verificar un objeto JSON reserializado altera la entrada al HMAC si cambian espacios, orden de claves o representación de valores. [Referencia Tive — Firma](../../docs/tive/webhook.md#firma-x-tive-signature)
- Validar cada entrega mediante la API remota introduce una dependencia de red antes de confirmar la recepción. El verificador local se puede ejecutar con la clave configurada. [Referencia Tive — Firma](../../docs/tive/webhook.md#firma-x-tive-signature) · [Referencia Tive — Autenticación](../../docs/tive/api.md#autenticación-y-cuenta)
- Confirmar y después persistir en segundo plano deja una ventana de pérdida si se interrumpe el proceso. Una cola en memoria también pierde entregas ante un reinicio.
- Usar la firma, un hash del cuerpo o `Alert.AlertId` para identificar recepciones mezclaría reenvíos o fases de una alerta con la idempotencia de escritura local. [Referencia Tive — Flujos y suscripción](../../docs/tive/webhook.md#flujos-y-suscripción) · [Referencia Tive — Entrega](../../docs/tive/webhook.md#entrega-orden-y-reintentos)
