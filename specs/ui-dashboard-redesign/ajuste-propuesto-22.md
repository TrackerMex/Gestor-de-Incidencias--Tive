# Propuesta de ajuste de #22 tras el rediseño de #25

Borrador del 14 de diciembre de 2026 para la [especificación de design-system](../design-system/requirements.md). La aprobación del rediseño y de su paleta cubre #25. El cambio de alcance de #22 requiere una decisión propia del humano antes de iniciar esa feature.

## Referencia de la fase 0

Mantener las fases 0 → 1 → 2 → 3 → 5 y el objetivo de conservar la apariencia. Sustituir las precondiciones en requisitos, diseño, tareas y en el futuro generador de referencias. R6 y R9 deben exigir que #21, #23, #24 y #25 estén cerradas. Registrar el commit integrado y el entorno de referencia. Generar huellas, instantánea de tokens, manifiesto, PNG e inventario del control sobre esa versión. Comparar dos pasadas con los umbrales originales.

Para R1, R5 y R7 se adoptan los generadores versionados `apps/web/tests/ui-redesign-{a,b}.spec.ts` y `helpers/visual/fixture.ts`. El listado de `matrix()` en la parte B determina los nombres. Se conserva la comprobación de axe y desbordes en cada estado, sin ampliar excepciones.

| Estados de referencia | Cuenta |
|---|---:|
| Parte A, siete vistas en seis tamaños y dos temas, más dos estados de sesión | 86 |
| Parte B, Monitoreo con detalle, Histórico, Guardia, cierre guiado y detalle sin ubicación | 50 |
| Monitoreo sin selección en cinco tamaños, detalle a 1280 y panel Vistas en dos tamaños, ambos temas | 16 |
| Página 2 de Monitoreo a 768, 1280 y 1440, Histórico con detalle a 1440 y Guardia · Histórico a 360 y 390, ambos temas | 12 |
| **Total** | **164** |

R8 adopta las pruebas de valores computados de `ui-theme.spec.ts` y conserva el control de higiene R36 de #25 sobre el acceso a reglas CSS. R3 incluye interacción de Anterior y Siguiente, tanto habilitados como deshabilitados, y el foco al cambiar de página.

## Valores que deben conservarse

Para R4 y R10–R13 usar la [tabla de tokens de #25](design.md#tokens-de-color) con las sustituciones de la [enmienda 2](requirements.md#enmienda-2--paleta-tracker-méxico-gps-2026-12-14). Tomar los valores computados de `app.css` y contrastarlos con R1–R4 y R48–R50 de #25 antes de extraer primitivos. Los roles que coinciden en color pueden compartir un primitivo y conservan sus nombres semánticos.

| Rol | Oscuro | Claro |
|---|---|---|
| Acento y fondo TM | `#80be48` | `#4d2d6c` |
| Letras TM | `#4d2d6c` | `#80be48` |
| Texto sobre el acento | `#171224` | `#ffffff` |
| Foco y línea de gráfica | `#cdb7f6` | `#5c498d` |
| Relleno de gráfica | `rgb(205 183 246 / 35%)` | `rgb(92 73 141 / 22%)` |
| Puntero | `#211b2a` | `#f1edf7` |
| Selección | `#2c2237` | `#eae4f3` |

- Incorporar al inventario semántico `--brand-bg`, `--brand-text`, `--content`, `--outline`, `--subtle`, `--count-bg`, `--chart-line`, `--chart-fill`, `--pin-halo` y `--backdrop`. Conservar la respuesta de gráficas y mapas al alternar el tema, el contraste de TM de 4,92:1 y los colores de severidad y atención. Retirar de R11 las altas del azul fijo de lecturas y de los dos fondos de diálogo antiguos.
- R12 vuelve a contar los repliegues. En esta rama quedan uno de `--on-accent` en Detail y dos de `--invalid-border` en app.css. Los tres de `--bleed` en AuditLogView corresponden a una variable local. Las reglas antiguas de severidad de Guardia ya desaparecieron. Evaluar con huellas la regla de navegación móvil para la página activa antes de retirarla. Solo retirar `--road` y `--road2` si se confirma que carecen de consumidores.
- R11 y R14–R16 conservan Inter e IBM Plex Mono. Con raíz de 16 px, los tamaños tipográficos son 12, 13, 14, 16, 17, 18, 20, 24, 28, 48 y 56 px. No existe `--type-title-wide`. Los radios son 7, 8, 10, 12, 14 y 999 px, y los espacios 2, 4, 8, 12, 16, 20, 24, 32 y 40 px. Recalcular el inventario de valores fuera de escala y conservar los que dependan del contexto.

## Componentes y controles

Para R17 sustituir la antigua tabla de 18 reglas por un inventario medido sobre los controles actuales. Agrupar por apariencia computada antes de crear variantes.

| Familia actual | Tratamiento propuesto |
|---|---|
| `.btn`, incluidos Anterior, Siguiente, Exportar y Volver | Acción secundaria. Mantener posición, iconos, foco y semántica de deshabilitado |
| `.btn.btn-primary` en acceso, administración, detalle, Guardia, avisos y cierre | Acción primaria. Mantener atajos, estado ocupado y tipo de envío |
| `.btn-icon` en cabecera y acceso | Acción de icono. Conservar etiqueta accesible y estado expandido o pulsado |
| `.notice-close`, `.context button`, `button.linklike` y acciones de formulario sin clase común | Comparar antes de agrupar. Conservar variantes locales solo donde las huellas difieran |
| `.segmented`, interruptores, enlaces de navegación, filas y píldoras | Conservar comportamiento propio y excluir del componente de acción |

- R18 conserva la etiqueta única `.sev`, incluidos Modo muro y la leyenda que ya la usa. Sin variante de contorno. Mantener texto y `data-severity` y distinguir los pines y puntos de leyenda de una etiqueta.
- R19 conserva `.dialog-card`, color `--panel`, borde `--line`, radio `--radius-shell` y fondo exterior `--backdrop`. La sesión mide `min(var(--shell-width), 27.5rem)` con relleno `--space-4`. Cierre guiado mide `min(48rem, calc(100% - 1rem))` con relleno interior `clamp(0.9rem, 3vw, 1.5rem)`. Conservar teclado y retorno del foco.
- R20 parte de cuatro selectores CSS por `aria-label`. Dos en app.css para Guardia móvil, uno en Detail para Detalle de la incidencia y otro en TiveLivePanel para Avisos de la consulta. Cambiar solo el selector conservando los nombres accesibles.
- R23 conserva `28px` en ui-console y `rgb(161, 161, 170)` en ops-readonly, junto al resto de expectativas ya vigentes, incluidas selección, paginación y filtros. En fases posteriores a la 0, ninguna modificación de las referencias para admitir diferencias.

## Alcance y decisión

Retirar del listado de consolidación futura los puntos resueltos en #25 sobre márgenes y huecos de consola, escala de muro, apariencia de severidad, selección y puntero, gráfica de lecturas, fondo de diálogos y peso 700. Conservar fuera de #22 cualquier cambio visual nuevo. Tras la decisión, actualizar coordinadamente requisitos, diseño, tareas y trazabilidad de #22 antes de empezar su fase 0.

- [ ] Aprobado por humano para actualizar la especificación de #22.
