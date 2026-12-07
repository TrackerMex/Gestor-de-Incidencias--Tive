# Specs para aprobar — revisión previa (2026-12-07)

> Documento para que el humano apruebe rápido cuatro specs en borrador.
> Solo lectura: no se ha tocado ninguna spec ni se ha hecho commit.
> Revisadas: #13 audible-alerts, #14 dashboard-filters, #15 analytics, #7 reconciliation.
> #8 gap-detection: **todavía no existe** `specs/gap-detection/requirements.md` en su worktree → no se revisa.

## Resumen rápido

| Spec | Formato del gate | Bloqueantes | Menores | ¿Lista para aprobar? |
| --- | --- | --- | --- | --- |
| #13 Avisos por voz (audible-alerts) | OK | 1 | 4 | Casi: basta con responder la pregunta 1 |
| #14 Filtros, KPIs y Excel (dashboard-filters) | OK | 3 | 5 | No: hay que corregir antes |
| #15 Analítica (analytics) | OK | 2 | 4 | No: dos definiciones por cerrar |
| #7 Conciliación (reconciliation) | OK | 2 | 4 | No: dos huecos de diseño |

**Formato del gate (las 4 specs):** la línea 3 es `status: draft` en los cuatro archivos; la casilla es exactamente `- [ ] Aprobado por humano (fecha: ____-__-__)`; los requisitos usan `- **Rn**:`; `traceability.md` tiene una fila `pendiente` por cada requisito (#13: R1–R12, #14: R1–R10, #15: R1–R10, #7: R1–R9). Ningún fallo de formato.

---

## #13 — Avisos por voz y sonido (audible-alerts)

### Qué hará

- Cuando entra una incidencia **nueva** (no cuando cambia de estado ni cuando cierra el sensor), el tablero suena un pitido y dice en voz alta: «Nueva incidencia [severidad]. [tipo]. Dispositivo [dispositivo]».
- Funciona en el tablero público, sin iniciar sesión. Nunca consulta a Tive.
- Un selector en la cabecera permite elegir: «Todas», «Críticas y relevantes», «Solo críticas» o «Silenciada». El navegador recuerda la elección.
- Por las reglas de los navegadores, el audio no suena hasta que alguien pulsa «Activar audio» en esa pestaña.
- Una bitácora en la pantalla lista los avisos que realmente sonaron, con hora de México.

### Preguntas para el humano (con la recomendación del autor)

1. **¿Qué opción del selector viene marcada la primera vez?** Recomendación del autor: «Críticas y relevantes».
   ⚠️ Ojo: con esa opción las incidencias **ordinarias no suenan** por defecto, y usted decidió que «la voz anuncia cada incidencia nueva». Si quiere respetar esa decisión al pie de la letra, elija **«Todas»**. (Ver hallazgo B1.)
2. **Si el tablero pierde la conexión un rato, al volver ¿se anuncian las incidencias que llegaron mientras tanto?** Recomendación: no anunciarlas (sí aparecen en la lista), para evitar una avalancha de voces; solo se anuncian las que lleguen desde la reconexión.
3. **Si el navegador no tiene voz de español de México, ¿se usa otra voz en español (por ejemplo, de España)?** Recomendación: sí; y si no hay ninguna voz en español, solo pitido + aviso en pantalla.
4. **¿La bitácora sobrevive si se recarga la página?** Recomendación: guardar hasta 100 avisos mientras la pestaña siga abierta; se borran al cerrarla. Al recargar no se repite el audio.

### Hallazgos

**Bloqueante**

- **B1. La recomendación de la pregunta 1 choca con una decisión suya.** «La voz anuncia cada incidencia nueva» frente a un modo inicial que calla las ordinarias.
  *Corrección:* que el autor cambie la recomendación a «Todas», o que añada en «Decisiones tomadas» que el humano acepta explícitamente que, por defecto, las ordinarias no suenen.

**Menores**

- **m1. Simulaciones.** #14 y #15 ocultan las incidencias de simulación, pero #13 no dice nada: el tablero anunciaría en voz alta una simulación. *Corrección:* añadir que las simulaciones no se anuncian (o se anuncian como «Simulación»), usando la misma regla de detección que #14/#15.
- **m2. Avalancha tras una conciliación.** La conciliación (#7) puede crear de golpe muchas incidencias antiguas (la primera vez revisa las últimas 24 h). #13 las anunciaría todas, una por una, porque son «nuevas» en el sistema. *Corrección:* decidir si las incidencias recuperadas por conciliación se anuncian, se agrupan en un único aviso («Se recuperaron N incidencias») o solo se muestran.
- **m3. Cuello de botella técnico.** Para numerar las llegadas sin saltos, el diseño hace que cada incidencia nueva espere su turno a nivel de base de datos. Con ráfagas (webhook + conciliación a la vez) puede frenar la creación de incidencias. Además no se da nombre a la tabla nueva. *Corrección:* nombrar la tabla y añadir una prueba de rendimiento con ráfaga simulada, o justificar por qué el volumen esperado lo permite.
- **m4. Texto muy técnico.** Requisitos y diseño son densos (cursores, transacciones, callbacks). No es un error, pero dificulta la aprobación; este resumen intenta compensarlo.

---

## #14 — Filtros, búsqueda, KPIs y exportar a Excel (dashboard-filters)

### Qué hará

- La lista de incidencias se puede filtrar combinando estado, tipo, severidad, dispositivo, envío, rango de fechas (hora de México) y una búsqueda libre. Todo es público.
- Accesos rápidos («chips»): Todas, Críticas, Sin atender, Mías (solo con sesión) y Simulaciones.
- Una franja de números (KPIs), pública y coherente con los filtros: abiertas, críticas (y cuántas sin atender), relevantes, ordinarias, la más antigua sin atender frente a su meta, y resueltas en el turno.
- Monitorista y admin pueden descargar en Excel (.xlsx) lo que tienen filtrado, hasta 5 000 filas, con fechas en hora de México. Cada exportación queda en `audit_log`.
- Los filtros quedan en la dirección de la página, así que se pueden compartir con un enlace.

### Preguntas para el humano (con la recomendación del autor)

1. **¿Con qué herramienta se genera el Excel?** Recomendación: la librería `exceljs`, protegiendo las celdas para que nadie pueda colar fórmulas peligrosas. (Es una decisión técnica; puede aceptarla sin más.)
2. **¿Qué es «el turno» en «resueltas en el turno»?** Recomendación: de momento, desde las 00:00 de hoy (hora de México) hasta ahora; si luego se definen turnos de 8 h, se ajusta.
3. **¿Qué pasa si lo filtrado pasa de 5 000 filas?** Recomendación: descargar las 5 000 más recientes y avisar en pantalla de que se recortó, en vez de fallar.
4. **¿El Excel incluye observaciones y notas de cierre?** El autor no da una recomendación clara («incluirlas… o mantenerlas omitidas»). Ver hallazgo B2: hace falta una respuesta sí/no.

### Hallazgos

**Bloqueantes**

- **B1. La ruta del Excel choca con otra ya aprobada y rompe una regla.** Propone `GET /api/dashboard/incidents/export`, pero ya existe `GET /api/dashboard/incidents/{id}` (#11): «export» se confundiría con el ID de una incidencia. Además, #9 aprobó que todo lo que cuelga de `/api/dashboard/` es público, y el Excel exige sesión.
  *Corrección:* mover la exportación a `GET /api/incidents/export` (donde #10 ya pone las acciones con sesión).
- **B2. No se sabe qué columnas lleva el Excel ni si lleva observaciones.** R4 solo dice «las filas filtradas», y además contiene una frase ambigua («nunca se exportan observaciones, notas ni filas sin sesión») que contradice la pregunta 4. Sin la lista de columnas no se puede comprobar el requisito.
  *Corrección:* añadir en R4 la lista exacta de columnas y dejar una sola regla sobre observaciones/notas de cierre según su respuesta a la pregunta 4 (la exportación siempre es con sesión, así que incluirlas no rompe ninguna decisión).
- **B3. «Mías» no está definido.** No dice qué incidencias son «mías»: ¿las que atendí, las que resolví, en las que escribí una observación? No se puede probar.
  *Corrección:* definirlo, por ejemplo «incidencias cuyo último Atender o Resolver hizo el usuario con sesión», a partir de los eventos de #10.

**Menores**

- **m1. KPIs distintos de los de `feature_list.json`.** La lista de features pide «abiertas, atendidas, tiempo de atención»; la spec sigue la maqueta (abiertas, críticas, relevantes, ordinarias, más antigua, resueltas en el turno) y omite «atendidas» y «tiempo de atención». *Corrección:* que el humano confirme que vale la versión de la maqueta (el tiempo de atención ya está en #15), o que se añadan esos dos KPIs con la misma fórmula que #15.
- **m2. «Abiertas» es ambiguo.** No dice si cuenta también las «En progreso». Además, `closedInShiftCount` se llama «cerradas» pero mide **resueltas por una persona**, lo que puede confundirse con el cierre del sensor. *Corrección:* definir «abiertas» y renombrar a `resolvedInShiftCount`.
- **m3. Simulaciones sin regla de detección.** Por defecto oculta las simulaciones de la lista, lo que cambia el comportamiento de la lista ya aprobada en #11, pero no dice cómo se reconoce una simulación (Tive aún no lo ha confirmado, #4). *Corrección:* usar una única regla compartida con #15 y #13, y dejar escrito que mientras #4 no la confirme no se oculta nada.
- **m4. Severidad calculada por otra vía.** Los KPIs y el filtro por severidad se calculan cruzando con la tabla del catálogo, pero #12 permite que un campo personalizado de Tive cambie la severidad y que los tipos desconocidos cuenten como «Relevante». *Corrección:* usar la misma regla que el resto (ver «Contradicciones entre specs», C1).
- **m5. Detalles de búsqueda y fechas.** La búsqueda incluye «ubicación», que no está en la tabla de incidencias, y no dice qué fecha usa el rango (¿la de apertura?). *Corrección:* aclarar ambos puntos. Además, los índices nuevos se solapan con #15 (ver C4).

---

## #15 — Analítica pública (analytics)

### Qué hará

- Una página pública «Analítica» (sin sesión) con selector de periodo: Hoy, 7 días o 30 días, con los días contados en hora de México.
- Cuatro cifras: total de incidencias, tiempo medio hasta que una persona atiende, porcentaje atendido dentro de la meta del catálogo, y número de dispositivos reincidentes.
- Gráficas: incidencias por tipo, por hora (hora de México, sin huecos en los cambios de horario) y por severidad, más el top 10 de dispositivos y los reincidentes (3 o más incidencias del mismo tipo en el periodo).
- Excluye las simulaciones de todas las cifras.
- Nunca muestra observaciones, notas ni nombres de operadores: solo números agregados.

### Preguntas para el humano (con la recomendación del autor)

1. **¿Cómo se reconoce una simulación de Tive?** Todavía no se sabe (lo confirmará #4). Recomendación: suponer provisionalmente un campo `IsSimulation` y cambiarlo en un solo sitio cuando #4 lo confirme.
2. **En 7 y 30 días, ¿la gráfica por hora muestra cada hora seguida o agrupa por hora del día (0–23)?** Recomendación: cada hora seguida (168 puntos en 7 días y 720 en 30).
3. **¿Desde cuántas repeticiones un dispositivo es «reincidente»?** Recomendación: 3 incidencias del mismo tipo en el periodo, ajustable por configuración.

### Hallazgos

**Bloqueantes**

- **B1. El «rango de fechas configurable» no está cubierto.** El criterio de aceptación pide un rango de fechas configurable, pero la spec solo ofrece tres periodos fijos (Hoy, 7 y 30 días).
  *Corrección:* añadir un rango libre «desde/hasta» (por ejemplo, de 90 días como máximo), o que el humano acepte por escrito que los tres periodos fijos bastan. Conviene añadirlo como pregunta 4.
- **B2. La «tasa de atención» puede engañar.** Solo cuenta las incidencias que alguien atendió o resolvió. Las que siguen sin atender, aunque lleven horas, no cuentan: el panel podría mostrar un 100 % con muchas incidencias abandonadas.
  *Corrección:* definir que una incidencia sin atender cuya meta ya venció cuenta como «fuera de meta» (y que solo quedan fuera las que aún están dentro de plazo). Conviene preguntarlo al humano.

**Menores**

- **m1. Índices duplicados con #14.** Las dos specs crean el mismo índice `incidents(opened_at)` y también `incidents(device_id, opened_at)`. *Corrección:* añadir en #15 «si no existen ya», igual que #14 (ver C4).
- **m2. Severidad calculada por otra vía** (igual que #14 m4; ver C1).
- **m3. «Dispositivos reincidentes» ambiguo.** R2 habla de «pares/dispositivos»: si un dispositivo repite dos tipos distintos, ¿cuenta una vez o dos? *Corrección:* fijar que cuenta dispositivos distintos.
- **m4. Aclaración (no es un error).** La tasa de atención usa acciones humanas (#10), no datos del webhook. Se publica solo como números agregados, sin autores ni notas, así que es compatible con sus decisiones. Conviene dejarlo escrito en «Decisiones tomadas».

---

## #7 — Conciliación con la API de Tive (reconciliation)

### Qué hará

- Cada 15 minutos pregunta a Tive por los envíos activos y recupera las lecturas y alertas que el webhook no llegó a entregar (revisa desde la última vez, con 30 minutos de solape).
- Cuando un envío termina, hace una última consulta y ya no lo vuelve a revisar.
- Lo recuperado se guarda sin duplicar lo que ya llegó por webhook y **no cambia el estado** de ninguna incidencia.
- Nunca pasa de 100 consultas por minuto, porque comparte el mismo cliente de Tive que el resto del sistema.
- Solo el admin ve el panel «Administración → Conciliación», con las cifras de la última ronda (hora de México) y el botón «Conciliar ahora», que queda registrado en `audit_log`.

### Preguntas para el humano (con la recomendación del autor)

1. **¿Se guarda un único «punto de avance» para todos los envíos o uno por envío?** Recomendación: uno global y, además, una marca por cada envío terminado para no repetir su consulta final. (Ver hallazgo B2: un punto por envío evitaría un problema serio.)
2. **¿Dónde se guarda el resumen de la última ronda?** Recomendación: en la tabla de checkpoints que ya existe, sin crear otra.
3. **¿Qué identificador de envío se usa al preguntar a Tive (`shipmentId` o `publicShipmentId`)?** Recomendación: `shipmentId` y, si falta, `publicShipmentId`; se cambia en un solo sitio cuando #4 lo confirme.

### Hallazgos

**Bloqueantes**

- **B1. Un criterio de aceptación queda sin cubrir.** «Confirmado cómo cruzar alertas de la API con las del webhook» se asigna a R4, pero R4 **da por hecho** que el ID es el mismo y deja la confirmación a #4, que sigue pendiente. La feature no podría cerrarse honestamente.
  *Corrección:* declarar que #7 depende de #4 (no se cierra hasta que #4 lo confirme), o añadir un requisito que detecte y registre cuando una alerta de la API no coincide con ninguna del webhook.
- **B2. Un solo envío con fallo bloquea toda la conciliación para siempre.** El punto de avance global solo se mueve si **todos** los envíos van bien. Si uno falla siempre (por ejemplo, si fue borrado en Tive), ninguna ronda avanza, la ventana de búsqueda crece sin límite y cada ronda tarda más y gasta más consultas.
  *Corrección:* llevar el avance por envío (cada envío sano avanza aunque otro falle), o poner un tope: tras N fallos seguidos, apartar ese envío, avisar en el panel y seguir con los demás.

**Menores**

- **m1. «Conciliar ahora» espera a que termine toda la ronda.** Con muchos envíos y el límite de 100 consultas por minuto, la ronda puede tardar minutos y la petición web caducaría. *Corrección:* responder «aceptado» enseguida y que el panel consulte el estado hasta que acabe.
- **m2. No dice si hay una ronda al arrancar el servidor.** #8 pedirá «conciliación automática al arrancar». *Corrección:* fijarlo en #7 (primera ronda al arrancar, sí o no) para que #8 no lo duplique.
- **m3. Cifra que se calcula pero no se muestra.** R5 cuenta «incidencias afectadas», pero ni la respuesta (R7) ni el panel (R8) la incluyen. *Corrección:* añadirla o quitarla.
- **m4. «Origen = api» en incidencias.** R4 habla de guardar incidencias con `source = 'api'`, pero la tabla de incidencias no tiene esa columna (solo lecturas y alertas la tienen). *Corrección:* aclarar que el origen se marca en lecturas y alertas, no en incidencias.

---

## Contradicciones entre specs

- **C1. La severidad puede salir distinta según la pantalla.** #13 obtiene la severidad con la regla completa del catálogo (#12), que incluye el posible campo personalizado de Tive y el valor por defecto «Relevante» para tipos nuevos. #14 (KPIs y filtro) y #15 (gráfica por severidad) la calculan cruzando directamente con la tabla del catálogo y no tienen en cuenta el campo personalizado. Resultado posible: la voz dice «crítica» y los KPIs la cuentan como relevante.
  *Propuesta:* una única fuente de severidad en base de datos, propiedad de #12 (una vista o función con la misma regla), que usen #13, #14 y #15.
- **C2. Simulaciones tratadas de tres maneras.** #15 las excluye con un campo provisional (`IsSimulation`); #14 las oculta de la lista sin decir cómo las reconoce, y con ello cambia la lista ya aprobada en #11; #13 las anunciaría por voz.
  *Propuesta:* una sola regla compartida, ajustable cuando #4 la confirme, y una frase en cada spec sobre qué hace con ellas.
- **C3. KPIs de #14 frente a #15.** Son conjuntos distintos y eso está bien (#14 es «ahora mismo», #15 es «periodo»). Pero si #14 añade el «tiempo de atención» que pide `feature_list.json`, debe usar exactamente la fórmula de #15 (primer Atender o Resolver menos la apertura). Además, #14 mide «resueltas en el turno» y #15 no mide resueltas: hay que vigilar que las palabras «abiertas», «atendidas» y «resueltas» signifiquen lo mismo en las dos pantallas.
- **C4. Índices duplicados.** #14 y #15 crean el mismo índice `incidents(opened_at)` y también `incidents(device_id, opened_at)`. La segunda migración fallaría o duplicaría índices. *Propuesta:* que solo una spec los cree (la primera que se implemente) y la otra diga «si no existen».
- **C5. Conciliación manual (#7) frente a la reprogramación de #10.** No se contradicen, pero se parecen y las dos son del admin: «Conciliar ahora» (#7) **trae** datos de Tive, y «Reprogramar sincronización» (#10) **reenvía** a Tive un cambio de estado que falló. #7 respeta que la conciliación no toca el estado humano, y #10 deja fuera traer estados de Tive: coherentes.
  *Propuesta:* nombres y explicaciones distintos en la interfaz para que el admin no los confunda, y confirmar que «conciliación manual» en la decisión del humano se refiere a #7.
- **C6. Conciliación (#7) frente a voz (#13).** Lo que recupere #7 crea incidencias nuevas, y #13 las anunciará aunque tengan horas (ver #13 m2). Hay que decidirlo en una de las dos specs.
- **C7. Disparador de #8 frente a #7 (para cuando exista #8).** #8 «dispara la conciliación sin esperar la ronda» y quiere consultar envíos concretos con el dispositivo silencioso. #7 solo ofrece una ronda completa, protegida para que no haya dos a la vez (si ya hay una en marcha, la otra se salta). *Propuesta:* que #7 deje preparada una entrada interna «ejecutar ronda (opcionalmente solo estos envíos) con motivo: automática/manual/hueco», y que #8 la reutilice sin crear un segundo bucle. Además, #7 debe fijar si hace una ronda al arrancar (#7 m2).
- **C8. Rutas públicas fuera de `/api/dashboard/`.** #9 aprobó «sin sesión: `GET /health` y `GET /api/dashboard/*`». #15 añade `/api/analytics` (pública) y #14 quería meter una ruta privada dentro de `/api/dashboard/` (ver #14 B1). *Propuesta:* mantener la regla «`/api/dashboard/*` siempre público y lo privado fuera», y anotar `/api/analytics` como ruta pública adicional.

## Correcciones que el leader debería mandar antes de pedir la aprobación

1. **#14:** mover el Excel a `GET /api/incidents/export`; añadir en R4 la lista de columnas con una sola regla sobre observaciones y notas; definir «Mías»; aclarar «abiertas» y renombrar `closedInShiftCount` a `resolvedInShiftCount`.
2. **#15:** añadir un rango libre desde/hasta (o la pregunta 4 para que el humano acepte los tres periodos fijos); redefinir la tasa de atención para que cuente como fuera de meta las incidencias sin atender cuya meta venció; «si no existen» en los índices.
3. **#7:** declarar la dependencia de #4 para el cruce de IDs (o un requisito de detección de discrepancias); evitar que un envío con fallo congele el avance (avance por envío o tope de reintentos); hacer que «Conciliar ahora» responda enseguida; fijar si hay ronda al arrancar.
4. **#13:** alinear la recomendación del modo inicial con «la voz anuncia cada incidencia nueva» (proponer «Todas»); decidir qué pasa con las simulaciones y con las incidencias recuperadas por conciliación.
5. **Transversal (#12/#13/#14/#15):** fijar una única fuente de severidad y una única regla de simulación compartidas, y asignar a una sola spec la creación de los índices de `incidents`.
