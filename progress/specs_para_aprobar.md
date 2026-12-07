# Specs para aprobar — documento final (2026-12-07)

> Cinco specs en borrador, ya corregidas tras la primera revisión: #13, #14, #15, #7 y #8.
> Este documento solo resume. No se ha tocado ninguna spec ni se ha hecho commit.
> Las preguntas llevan **numeración global (1–21)**. Puede contestar «acepto todas las recomendaciones», «acepto todas menos la 6 y la 19», o responderlas por número.

## Estado de un vistazo

| Spec | Preguntas | Estado |
| --- | --- | --- |
| #13 Avisos por voz y sonido | 1–6 | ✅ Lista para aprobar |
| #14 Filtros, KPIs y Excel | 7–11 | ✅ Lista para aprobar |
| #15 Analítica pública | 12–15 | ✅ Lista para aprobar |
| #7 Conciliación con Tive | 16–18 | ✅ Lista para aprobar |
| #8 Detección de huecos | 19–21 | ✅ Lista para aprobar (el bloqueante quedó resuelto: #7 guarda los envíos activos y el intervalo de reporte, y #8 los lee) |

**Formato del gate:** correcto en las cinco specs. La línea 3 es `status: draft`, la casilla de aprobación tiene el formato exigido, los requisitos van numerados como `- **Rn**:` y la trazabilidad tiene una fila «pendiente» por requisito (#13: 14, #14: 10, #15: 10, #7: 9, #8: 12).

**Bloqueantes de la revisión anterior:** los 8 están resueltos.

| Spec | Bloqueante anterior | Cómo quedó |
| --- | --- | --- |
| #13 | El modo inicial callaba las ordinarias | La recomendación ahora es «Todas» |
| #14 | La ruta del Excel chocaba con otra | Movida a `/api/incidents/export`, que exige sesión |
| #14 | No se sabía qué columnas tenía el Excel | Lista fija de 13 columnas |
| #14 | «Mías» no estaba definido | Son las incidencias cuyo último Atender o Resolver hizo el usuario |
| #15 | No había rango de fechas libre | Añadido «Desde/Hasta» de hasta 90 días |
| #15 | La tasa de atención podía engañar | Las incidencias sin atender con la meta vencida cuentan como fuera de meta |
| #7 | No cubría el cruce de IDs entre la API y el webhook | Dependencia de #4 declarada; se registran las discrepancias |
| #7 | Un envío con fallo congelaba toda la conciliación | Avance independiente por envío; tras 5 fallos seguidos, el envío se aparta y se avisa |

---

## #13 — Avisos por voz y sonido (audible-alerts) · ✅ Lista para aprobar

**Qué hará**

- Cuando entra una incidencia **nueva**, el tablero hace un pitido y dice: «Nueva incidencia [severidad]. [tipo]. Dispositivo [dispositivo]». Los cambios de estado y el cierre del sensor no se anuncian.
- Funciona en el tablero público, sin sesión, y nunca consulta a Tive.
- Un selector en la cabecera ofrece Todas, Críticas y relevantes, Solo críticas y Silenciada. El navegador recuerda la opción elegida.
- Por las reglas de los navegadores, el audio no suena hasta que alguien pulsa «Activar audio» en esa pestaña.
- Una bitácora en pantalla lista los avisos que sonaron, con hora de México. Las simulaciones y las incidencias recuperadas tarde por la conciliación se tratan aparte (preguntas 5 y 6).

**Preguntas para el humano**

1. **¿Qué opción del selector viene marcada la primera vez?** Recomendación: **«Todas»**, para que se anuncie cada incidencia nueva. El audio sigue apagado hasta pulsar «Activar audio».
2. **Si el tablero pierde la conexión un rato, al volver ¿se anuncian las incidencias que llegaron mientras tanto?** Recomendación: no se anuncian por voz. Sí aparecen en la lista y quedan anotadas en la bitácora, para evitar una avalancha de voces.
3. **Si el navegador no tiene voz de español de México, ¿vale otra voz en español?** Recomendación: sí. Si no hay ninguna voz en español, solo suena el pitido y aparece el aviso en pantalla.
4. **¿La bitácora sobrevive si se recarga la página?** Recomendación: sí, hasta 100 entradas mientras la pestaña siga abierta, sin repetir el audio. Se borra al cerrar la pestaña.
5. **Las simulaciones de Tive, ¿se anuncian?** Recomendación: no suenan, pero se ven en el tablero. La forma de reconocerlas es la misma que en #14 y #15 (preguntas 11 y 12).
6. **Las incidencias que recupera la conciliación (#7) con retraso, ¿se anuncian por voz?** Recomendación: no suenan. Aparecen en la lista y en la bitácora como «Recuperada por conciliación · sin audio».
   *Nota:* si quiere que la voz anuncie literalmente **todo** lo nuevo, conteste «no» a esta pregunta. Tenga en cuenta que la primera conciliación puede recuperar muchas incidencias de golpe.

---

## #14 — Filtros, búsqueda, KPIs y exportar a Excel (dashboard-filters) · ✅ Lista para aprobar

**Qué hará**

- La lista se filtra combinando estado, tipo, severidad, dispositivo, envío, fechas (hora de México) y una búsqueda libre por dispositivo, envío, ID o dirección. Todo es público.
- Accesos rápidos: Todas, Críticas, Sin atender, Mías (solo con sesión: las que yo atendí o resolví por última vez) y Simulaciones.
- Una franja de cifras, pública y coherente con los filtros: abiertas (incluye «En progreso»), críticas (y cuántas sin atender), relevantes, ordinarias, la más antigua sin atender frente a su meta y resueltas por una persona en el turno.
- Monitorista y admin descargan en Excel lo filtrado, hasta 5 000 filas, con 13 columnas fijas. El Excel **incluye** quién atendió, el resultado, las notas de cierre y la última observación. Esto es posible porque descargar siempre exige sesión. Cada descarga queda en `audit_log`.
- Los filtros quedan en la dirección de la página, así que se pueden compartir con un enlace.

**Preguntas para el humano**

7. **¿Con qué herramienta se genera el Excel?** Recomendación: la librería `exceljs`, con protección para que nadie pueda colar fórmulas peligrosas. Es una decisión técnica: puede aceptarla sin más.
8. **¿Qué es «el turno» en «resueltas en el turno»?** Recomendación: de momento, desde las 00:00 de hoy (hora de México) hasta ahora. Si más adelante se definen turnos de 8 h, se ajusta.
9. **¿Qué pasa si lo filtrado pasa de 5 000 filas?** Recomendación: descargar las 5 000 más recientes y avisar en pantalla de que el archivo se recortó.
10. **¿Las cifras son las de la maqueta o las de la lista de features?** La lista de features hablaba de «atendidas y tiempo de atención». Recomendación: usar las de la maqueta (descritas arriba), porque el tiempo de atención ya está en Analítica (#15).
11. **¿Cómo se reconoce una simulación mientras Tive no lo confirme (#4)?** Recomendación: una sola regla para #13, #14 y #15, que se cambia en un único sitio. Hoy no oculta nada real. *Es la misma pregunta que la 12: conteste igual.*

---

## #15 — Analítica pública (analytics) · ✅ Lista para aprobar

**Qué hará**

- Página pública «Analítica», sin sesión. Periodos: Hoy, 7 días, 30 días o un rango libre «Desde/Hasta» de hasta 90 días, contado en hora de México.
- Cuatro cifras:
  - total de incidencias;
  - tiempo medio hasta que una persona atiende;
  - porcentaje atendido dentro de la meta del catálogo (las incidencias sin atender con la meta vencida cuentan como fuera de meta);
  - número de dispositivos reincidentes.
- Gráficas por tipo, por hora (sin huecos en los cambios de horario) y por severidad, más el top 10 de dispositivos y los reincidentes.
- Excluye las simulaciones. Solo muestra números agregados: nunca observaciones, notas ni nombres de operadores.

**Preguntas para el humano**

12. **¿Cómo se reconoce una simulación?** Recomendación: la misma regla única de la pregunta 11.
13. **En 7 y 30 días, ¿la gráfica por hora muestra cada hora seguida?** Recomendación: sí, cada hora seguida (168 puntos en 7 días y 720 en 30).
14. **¿Desde cuántas repeticiones un dispositivo es «reincidente»?** Recomendación: 3 incidencias del mismo tipo en el periodo. El valor es ajustable y se cuentan dispositivos distintos.
15. **¿Basta con los periodos fijos o hace falta un rango libre?** Recomendación: los tres periodos fijos más un rango libre «Desde/Hasta» de hasta 90 días.

---

## #7 — Conciliación con la API de Tive (reconciliation) · ✅ Lista para aprobar

**Qué hará**

- Cada 15 minutos pregunta a Tive por los envíos activos y recupera las lecturas y alertas que el webhook no entregó, sin duplicar nada y **sin cambiar el estado** de ninguna incidencia.
- Lleva el avance **por envío**: si un envío falla, los demás siguen avanzando. Tras 5 fallos seguidos, ese envío se aparta y se avisa en el panel.
- Cuando un envío termina, hace una última consulta y ya no lo vuelve a revisar. Nunca pasa de 100 consultas por minuto.
- Solo el admin ve «Administración → Conciliación». El botón «Conciliar ahora» responde enseguida, la ronda sigue en segundo plano y la acción queda en `audit_log`.
- Ofrece a #8 una «puerta» interna para pedir una ronda antes de tiempo. Nunca corren dos rondas a la vez.
- No se da por terminada hasta que #4 confirme con datos reales cómo casan las alertas de la API con las del webhook.

**Preguntas para el humano**

16. **¿El avance se lleva por envío, con tope de fallos?** Recomendación: sí, un avance por envío y apartar el envío tras 5 fallos seguidos, con aviso visible.
17. **¿Dónde se guarda el resumen de la última ronda?** Recomendación: en la tabla de puntos de avance que ya existe, sin crear una nueva.
18. **¿Qué identificador de envío se usa al preguntar a Tive?** Recomendación: `shipmentId` y, si falta, `publicShipmentId`. Se cambia en un solo sitio cuando #4 lo confirme.

---

## #8 — Detección de huecos (gap-detection) · ⛔ Con 1 bloqueante

**Qué hará**

- Al arrancar el servidor pide una conciliación completa, sin esperar los 15 minutos de la ronda normal.
- Si hay envíos activos y no llega ningún webhook durante un tiempo (15 min propuestos), registra una alarma de silencio y pide una conciliación completa.
- Si un dispositivo concreto pasa su intervalo de reporte (más un margen) sin enviar datos, pide una conciliación solo de su envío.
- Muestra en la cabecera, a todo el mundo, el indicador «Webhook Tive en línea · último evento hace N s» y sus variantes: sin eventos recientes, sin envíos activos, esperando eventos y estado no disponible.
- Nunca habla con Tive directamente: siempre pide la ronda a #7 por la puerta compartida. Si ya hay una ronda en marcha, lo vuelve a intentar más tarde. Además, evita pedir rondas en ráfaga.

**Encaje con #7:** correcto en lo esencial.
- Las dos specs usan la misma puerta («aceptada», «ocupada», «no disponible») y el mismo candado.
- #7 no hace ronda al arrancar porque esa ronda la pide #8, así que no se duplica.
- La consulta de un envío concreto usa el avance por envío de #7.

**Preguntas para el humano**

19. **¿Con qué umbrales se empieza?** Recomendación: 15 min de silencio global, 5 min de margen por dispositivo, una revisión cada 30 s, datos de envíos válidos durante 15 min como máximo y al menos 2 min entre peticiones. Todos los valores son ajustables.
20. **¿La conciliación de arranque corre también tras un apagado ordenado, no solo tras una caída?** Recomendación: sí, en cada arranque, porque es más seguro.
21. **Los envíos de prueba «Run Test» de Tive, ¿cuentan como actividad del webhook?** Recomendación: sí, mientras #4 no confirme cómo distinguirlos. Si luego se excluyen, se aplica lo mismo al indicador y a la alarma.

---

## Hallazgos que siguen abiertos

**Bloqueante (1)**

- **#8 — Nadie se encarga de la lista de envíos activos.** Para detectar el silencio y los dispositivos callados, #8 necesita saber qué envíos están activos, qué dispositivos llevan y cada cuánto reportan. Esos datos solo los tiene Tive. Hoy la base local no tiene una tabla de envíos, #8 no quiere llamar a Tive y su diseño dice que esa lista «la implementará el proveedor del contexto de envíos», sin decir quién. Como #8 no actúa cuando no tiene la lista, la alarma de silencio y la consulta por dispositivo **nunca se dispararían**: dos de sus tres criterios de aceptación quedarían sin cumplir.
  *Corrección para el leader:* asignar un responsable antes de pedir la aprobación. Opción recomendada: que #7, en cada ronda, guarde la lista de envíos activos que ya obtiene de Tive, con la hora de la consulta. Que guarde también el intervalo de reporte de cada dispositivo (Tive lo da como `transmissionInterval`), usando el cliente compartido y respetando el límite de consultas. Hay que reflejarlo en las dos specs, #7 y #8.

**Menores (no impiden aprobar, conviene anotarlos)**

- **Regla de simulaciones con dos redacciones.**
  - #14 y #15 proponen usar provisionalmente un campo `IsSimulation`.
  - #13 dice que hasta que #4 lo confirme no se apoyará en ningún campo supuesto, y distingue simulación, real e indeterminada.
  - En la práctica hoy no cambia nada, porque no se oculta ni se silencia nada real.
  - *Corrección:* al implementar, unificar la redacción en una sola regla con dueño claro (por ejemplo, el primero de #13, #14 o #15 que se implemente), junto con el criterio de «Run Test» de #8 (pregunta 21).
- **Severidad calculada en base de datos sin dueño.** #14 y #15 citan una «vista compartida» con la regla de severidad de #12, pero la spec aprobada de #12 no la incluye. *Corrección:* que la cree la primera de #14 o #15 que se implemente, dentro del módulo de #12, y que la otra la reutilice.
- **#7: puerta de #8 poco detallada.** #7 solo describe la respuesta «ocupada». Las respuestas «aceptada» (en cuanto toma el candado) y «no disponible» están en #8, pero no en #7. *Corrección:* copiar en #7 los tres resultados.
- **#7: marcar el origen.** #7 debe marcar como «api» el origen de las incidencias que cree; el sistema ya lo admite. #13 lo necesita para la pregunta 6. *Corrección:* una frase en R4 de #7.
- **#7: envíos apartados sin salida definida.** No se dice cómo vuelve a revisarse un envío apartado (¿automáticamente al cabo de un tiempo, o desde el panel?), ni qué pasa si #8 pide justo ese envío. *Corrección:* definirlo en #7.
- **#8: el aviso de silencio es discreto.** La «alarma» por silencio es un registro interno más el texto de la cabecera; no hay sonido ni otro aviso a los operadores. *Corrección:* si se quiere algo más visible, decidirlo ahora o dejarlo para una feature posterior.


## Actualización del leader (2026-12-07)

El bloqueante de #8 quedó resuelto. #7 (ahora con 10 requisitos) guarda en cada ronda la lista de envíos activos y el intervalo de reporte de cada dispositivo. #8 los lee mediante un puerto, sin consultar Tive por su cuenta, y define qué pasa antes de la primera ronda. Las cinco specs están listas para la aprobación humana.
