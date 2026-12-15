# Implementación de TIV-28 · fase 1

El usuario aprobó R1–R10 el 15 de diciembre de 2026. La primera etapa cubre la herramienta local de auditoría y no incluye el selector administrativo.

## Desarrollo y comprobaciones

- Los subagentes prepararon pruebas e implementación del transporte, del inventario y de la cobertura. El coordinador integró la selección de cuentas y los informes. El historial local separa pruebas (`55276c4`) e implementación (`b58e9cb`). La separación de los commits se hizo después de integrar los cambios. La [trazabilidad](../specs/tive-alert-presets/traceability.md) referencia las pruebas de cada requisito.
- La primera suite completa falló en R12 de TIV-5. El contrato prohíbe una capa de aplicación en el cliente HTTP. Se reprodujo con el test de módulo, se trasladó el caso de uso a `verification/application` y pasaron las 19 comprobaciones de arquitectura, módulo, orquestación y salida. Se mantuvieron intactas las pruebas anteriores.
- Pasaron las 23 pruebas focalizadas de R1–R10 y el chequeo de tipos de la API. Con las credenciales de ejemplo la CLI se detuvo antes de enviar tráfico.
- Se comprobó el flujo completo con un transporte simulado inyectado, dos cuentas con IDs de presets compartidos, diez nombres coincidentes en A1 y tres en A2. De 25 solicitudes simuladas, una correspondió a autenticación, una al listado, 15 a A1 y ocho a A2. Se confirmó la referencia inferida en A1 y la ausencia de comparación en A2. Los dos informes contienen 13 respuestas. La regla de batería del tramo no se atribuyó al dispositivo. No se conservaron datos de este ensayo.
- La [guía de operación](../docs/tive/auditoria-presets.md) describe los permisos, la ejecución privada y los límites de la evidencia. No se ha consultado ninguna cuenta real.

## Entrega verificada

El segundo `./init.sh` terminó con código 0 en un entorno aislado con PostgreSQL 18. Pasaron 502 pruebas unitarias de API, 101 unitarias de web, 269 de Playwright, 54 de raíz, 204 de integración de API y cuatro de integración de raíz. Total de 1.134 sin omisiones, incluidas las 23 nuevas. La suite web compiló con Vite. Oxfmt y el chequeo de tipos pasaron, con cero advertencias y errores de Svelte. Se descartaron solo las capturas regeneradas por Playwright.

El usuario configurará OAuth en el servidor y avisará para listar las cuentas. Queda pendiente confirmar la referencia y la cobertura en datos reales.
