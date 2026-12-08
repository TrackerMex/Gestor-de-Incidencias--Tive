# Implementación de Analítica · TIV-19

| Requisito | Test | Evidencia |
| --- | --- | --- |
| R1 | `apps/api/src/analytics/infrastructure/analytics-mount.integration.test.ts` · «cuenta dispositivos únicos de lecturas e incidencias en el mismo periodo público» | Consulta sin sesión. Deduplica lecturas e incidencias en Postgres, incluye incidencias sin telemetría y respeta el intervalo y la regla de simulaciones. Devuelve tres ceros para un periodo vacío. |
| R2 | `apps/web/tests/analytics.spec.ts` · «tres KPIs con solo lecturas, dos temas y teclado a 360 px» y «una respuesta atrasada no pisa los KPIs vigentes y un error no muestra ceros» | Las tarjetas mantienen los tokens de Analítica y siguen visibles si hay lecturas sin incidencias. Se verificaron carga, error, teclado, ambos temas y periodos con respuestas fuera de orden. |

## Cambios

- La API agrega los conteos en la consulta de KPIs existente. El conjunto monitoreado une los dispositivos de las lecturas y las incidencias elegibles. Usa las fuentes locales ya normalizadas y conserva el acceso público.
- Analítica consume los campos nuevos y muestra los KPIs también cuando el periodo no contiene incidencias. Las gráficas conservan su comportamiento.
- La trazabilidad enlaza las pruebas de R1 y R2. El hash queda a cargo del leader.

## Verificación

- El caso de integración de R1 falló primero porque faltaban los tres campos. El e2e de R2 falló primero porque faltaban las tarjetas.
- 19 pruebas del módulo de Analítica, incluidas las de integración contra Postgres local, pasaron.
- La compilación web y los 6 casos Playwright de Analítica y accesibilidad pasaron.
- `pnpm typecheck` y `git diff --check` pasaron.
