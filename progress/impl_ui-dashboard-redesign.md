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
