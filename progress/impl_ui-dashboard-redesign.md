# Registro de aprobaciones — #25 ui-dashboard-redesign (TIV-25)

Registro de las aprobaciones humanas de capturas por fase (R37) y de las excepciones temporales aceptadas. Los reportes de cada fase están en `progress/impl_ui-dashboard-redesign-fase-<n>.md` y sus revisiones en `progress/review_ui-dashboard-redesign-fase-<n>.md`.

## Fase 1 — Tokens y estructura

- **Revisión:** `changes_requested` en la primera ronda (`06a4cf2`); `approved` en la segunda (`d2d8a2e`), con `./init.sh` completo en exit 0.
- **Capturas:** las 136 rutas de la matriz en `apps/web/tests/screenshots/ui-redesign/` (commits `0067b4d`, `9b70cb2` y `42baaa0`), más las sueltas de `apps/web/tests/screenshots/` regeneradas en esos commits. Revisadas por el humano en una galería local con la referencia `specs/ui-dashboard-redesign/reference/referencia-humano.png`.
- **Aprobación humana (2026-12-10):** «Si, continua», en respuesta a la pregunta del leader: «¿Apruebas las capturas de la fase 1 de la #25, aceptando las seis pantallas que aún se mueven al cargar hasta las fases 2 y 3 y dejando la cifra del muro para la fase 3?».
- **Excepciones aceptadas por el humano:**
  - **R34 (`CLS_PENDING`):** seis pantallas por encima de 0,10, acotadas con su peor valor de la fase 1 más 0,03 de ruido (`e1ad203`): 390 `/history`, 390 `/analytics`, 1440 `/`, 1440 detalle, 1440 `/history` y 1440 `/analytics`. Se retiran de la lista cuando las rehagan R17 y R21 (fase 2) y R26 (fase 3). `1440 /analytics` supera en 0,011 su valor de #20 en el peor caso (salto por cambio de fuente que ya existía).
  - **Muro (N2 de la segunda revisión):** a 360 y 768 px, «Más antigua sin atender» baja a 28 px y queda más pequeña que las otras cifras. Se corrige en R28 (fase 3), junto con N1 (cifras de 8 caracteres o más).
- **Observación conocida (H6):** las pantallas con shell siempre se desplazan al menos la barra superior más la cabecera (≈ 70 px en escritorio, 143 px en móvil); el pie queda fuera de la primera vista. Conocido por el humano al aprobar.

## Fase 2 — Monitoreo, Histórico y detalle

- **Revisión:** `changes_requested` en la primera ronda (`b59dde3`); `approved` en la segunda (`1140506`), con `./init.sh` completo en exit 0 (una repetición por `EADDRINUSE` en `r11-states`, que pasó en la segunda ejecución).
- **Capturas:** las de la matriz que cambian en la fase 2 y los 16 estados nuevos (`b86883f`, corregidas en `33c774a`). Revisadas por el humano en una galería local de 66 capturas agrupadas por pantalla, con la referencia `specs/ui-dashboard-redesign/reference/referencia-humano.png` arriba.
- **Aprobación humana (2026-12-11):** «si, apruebo las capturas, continúa con la fase 3», en respuesta a la pregunta del leader: «¿Apruebas las capturas de la fase 2 con estas cuatro diferencias?».
- **Diferencias con la referencia aceptadas por el humano:**
  - **Gráfica:** segmentos rectos entre puntos, con eje vertical titulado «Incidencias» y cuadrícula vertical.
  - **Identificadores largos:** se parten en 2 a 4 líneas en la cola (N3 de la revisión, previo a #25).
  - **«Más antigua sin atender»:** deja una línea vacía de 26 px cuando no hay meta.
  - **Detalle (H6 de la revisión):** salta 58 px (CLS 0,059, dentro de 0,10) cuando la incidencia abierta no está en la cola.
- **R34 (`CLS_PENDING`):** salen de la lista 390 `/history`, 1440 `/`, 1440 detalle y 1440 `/history` (`c24ee6e`), todas ≤ 0,10 (peor ≈ 0,056). Quedan solo 390 `/analytics` y 1440 `/analytics` hasta R26 (fase 3).
- **Pedidos nuevos del humano en la misma respuesta:** paginación en la cola de atención y el fallo «al aplicar los filtros me devuelve a la ruta `/?view=critical`». Van como enmienda 1 de la spec (fase 4), con aprobación humana propia antes de implementarse.

## Fase 3 — Resto de pantallas

- Revisión aprobada en tercera ronda (`d7db767`). 89 capturas modificadas frente a `d8e2d88`.
- El 2026-12-14, tras acceder a la vista previa de `fc81b7b`, el usuario respondió «si termina todo el rediseño» a la propuesta de cerrar la fase 3 y fusionar las ramas intermedias. Se registra su conformidad para continuar. No consta una inspección individual de las 89 imágenes.

## Fase 4 — Cola paginada, detalle y paleta

- La matriz de `84ceeef` contiene 164 capturas, incluidas las 12 nuevas de la segunda página en Monitoreo, Histórico y Guardia. El generador de `ac396ae` espera a que se vean la gráfica y las teselas del detalle. El usuario tuvo acceso a la galería y a la vista previa en su túnel SSH.
- **Aprobación visual del usuario, 2026-12-14.** Ante la pregunta sobre la matriz de 164, los 12 estados nuevos y la integración tras la revisión técnica, el usuario respondió «Sí, apruebo las capturas y el merge a main tras la revisión técnica».
- La autorización de integración en `main` queda condicionada al resultado favorable de la revisión independiente.
