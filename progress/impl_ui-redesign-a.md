# Implementación de #20 ui-redesign · Parte A

Rama `TIV-20-ui-redesign`. Alcance de esta entrega: tokens, cabecera y navegación comunes, Analítica, las cuatro secciones de Administración, Login y Modo muro.

## Archivos

- `apps/web/src/app.css`, `apps/web/src/App.svelte` y `progress/tokens-ready.txt`. Paleta, escalas y superficies compartidas con los nombres de tokens previos, márgenes alineados por ancho, menú global y navegación táctil. El diálogo de sesión usa el foco inicial del formulario, Escape y retorno al control de origen.
- `apps/web/src/pages/Analytics.svelte`. Periodo, siete KPIs, gráfica ajustable al contenedor en hora de México, distribuciones y rankings. Las filas se presentan con etiquetas cuando falta espacio y mantienen semántica de tabla.
- `apps/web/src/pages/Admin.svelte` y `apps/web/src/components/AuditLogView.svelte`. Navegación adaptativa y filas etiquetadas para Auditoría y Catálogo. Se conservan búsqueda y cursor, edición, usuarios y roles, estado y acción de conciliación.
- `apps/web/src/pages/Login.svelte` y `apps/web/src/pages/Wall.svelte`. Formulario con errores asociados y retorno público. Muro con reloj de México, cinco KPIs, críticas, mapa y cinta. Se reserva espacio para el estado del webhook y la carga en vivo.
- `apps/web/tests/ui-redesign-a.spec.ts` y `apps/web/tests/screenshots/ui-redesign/`. Capturas y pruebas de esta parte a partir de datos ficticios con tipos de Omnisource, hora fija, SSE simulado y teselas locales simuladas.

## Evidencia por requisito

La columna de captura usa el prefijo del archivo en `apps/web/tests/screenshots/ui-redesign/`. La matriz combina 360 × 800, 390 × 844, 768 × 1024, 1024 × 768, 1440 × 900 y 1920 × 1080 con los temas oscuro y claro.

| R-id | Prueba | Captura |
| --- | --- | --- |
| R1 | `ui-redesign-a.spec.ts` · matriz de temas y navegación por teclado. `ui-theme.spec.ts` · fuentes locales, tokens y cambio de tema persistente. | Toda la matriz A |
| R2 (parte A) | Matriz con datos, nulos, fechas y roles. `analytics-a11y.spec.ts`, `admin-catalog.spec.ts`, `audit-tive-live.spec.ts` (R5) y `reconciliation.spec.ts` cubren lectura pública, guardias y operaciones administrativas existentes. | `analitica-*`, `admin-*`, `login-*`, `muro-*` |
| R5 | Matriz de siete KPIs, gráfica y ranking. `analytics.spec.ts` cubre periodos, lecturas sin incidencias, errores, reintento y respuestas tardías. | `analitica-*` |
| R6 | Matriz de cuatro secciones. `admin-catalog.spec.ts` · guardias, edición y guardado. `audit-tive-live.spec.ts` (R5) · búsqueda, cursor y errores. `reconciliation.spec.ts` · última ronda y disparo manual. | `admin-{auditoria,catalogo,usuarios,conciliacion}-*` |
| R7 | Matriz de Login y casos adicionales de error, sesión expirada en altura reducida, diálogo a 320 px y retorno de foco con Escape. `ui-login.spec.ts` y `ui-a11y.spec.ts` · estados normal, inválido, expirado y enviando. | `login-*`, incluidas las dos capturas suplementarias |
| R8 | Matriz de reloj, cinco KPIs, críticas, mapa con atribución, dato sin coordenadas, cinta con simulación y recarga SSE. A 1920 × 1080 comprueba que la vista cabe en pantalla. `ui-console.spec.ts` · enlace a Modo muro y regreso. | `muro-*` |
| R10 (parte A) | Matriz de reflujo sin desplazamiento horizontal, acceso al menú y control táctil a 44 px. Caso adicional de diálogo y reflujo a 320 px. | Toda la matriz A y `login-dialogo-expirado-320x440-light.png` |
| R11 (parte A) | Axe sin hallazgos serios o críticos en las capturas, prueba de teclado en el menú y verificación de foco inicial, tabulación y retorno en el diálogo. Pruebas históricas de axe en Analítica, Administración y Login. | Toda la matriz A y casos adicionales de sesión |
| R12 (muro) | `ui-redesign-a.spec.ts` · tres cargas y una actualización SSE por repetición a 390 y 1440 px con movimiento reducido y CLS máximo ≤ 0.10. | `muro-*` |
| R13 (parte A) | 84 capturas de la matriz y dos estados suplementarios de Login. Pruebas de regresión existentes ejecutadas con sus aserciones y selectores originales. | 86 PNG de esta entrega |

## Verificación y revisión

- Instalación con `pnpm install --frozen-lockfile`, build de Vite y typecheck web con cero errores y advertencias.
- Regresión afectada: 37 casos de catálogo/guardias, Analítica, conciliación, navegación/consola, Login, vistas y tema. Cuatro casos adicionales de Auditoría y tres de axe históricos. La matriz nueva tiene 16 casos Playwright.
- El color de borde del formulario inválido usa un token funcional separado. Mantiene la aserción de Login oscuro y deja a la severidad con los colores aprobados. Las pruebas de regresión conservaron sus aserciones y selectores.
- Comparé las capturas con los layouts de `design.md`. En móvil los rankings y registros angostos enseñan sus etiquetas, Login mantiene alcanzable el retorno público y el muro apila críticas y mapa. En escritorio Administración conserva la navegación lateral y el muro da la mayor superficie al mapa.
- La revisión humana de capturas, la comprobación manual con lector de pantalla y la verificación integrada de Parte B quedan para la entrega conjunta. La evidencia de CLS de este informe cubre Modo muro. El leader puede completar la trazabilidad global con el hash de integración.
- Ejecución acotada a las pruebas afectadas, sin `./init.sh` completo. La entrega queda sin commit.
