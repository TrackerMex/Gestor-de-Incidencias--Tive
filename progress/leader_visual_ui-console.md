# Notas del leader: captura `main-oscuro.png` vs `docs/design/maqueta/Main.dc.html` (2026-12-08)

La estructura ya es la de la maqueta (cabecera, franja de KPIs, cola · detalle · contexto, tema oscuro, IBM Plex). Pero todavía **no se ve como la maqueta**. Diferencias a corregir:

## Cabecera
1. El estado del webhook aparece como texto rojo suelto. En la maqueta es una píldora con borde `--line`, punto de color y «Webhook Tive en línea · último evento hace N s» (o su estado degradado, con el mismo formato de píldora).
2. «Vista pública · solo lectura» + «Iniciar sesión» caen en una segunda fila. Deben ir en la misma fila de la cabecera, a la derecha (`flex-wrap` solo en anchos chicos).
3. Los botones del modo de audio («Todas», «Críticas y relevantes», «Solo críticas», «Silenciada», «Activar audio», «Bitácora de avisos») están dentro de la cola. En la maqueta el modo de voz es **un solo `<select>` «Voz» en la cabecera**. Mueve ahí el control (manteniendo la activación por gesto de #13) y deja la bitácora de avisos accesible sin ocupar la cola.

## Franja de KPIs
4. Cada KPI debe ser etiqueta arriba (12 px, `--muted`) y valor grande debajo (26 px mono). Hoy es «Abiertas: 2» en línea y las tarjetas son muy altas.
5. «Más antigua sin atender» muestra el UUID completo, fecha y un texto que se desborda. Maqueta: solo la duración grande (mm:ss u «h:mm», en `--crit` si excede la meta) y «meta [N min]» al lado. Sin UUID.
6. Etiqueta «Resueltas en turno» → «Cerradas en el turno», como la maqueta (manteniendo `resolvedInShiftCount`).

## Cola de atención
7. Demasiadas filas de chips: estado («Todos/Abiertas/En progreso/Resueltas») + vistas («Historial completo/Críticas/Sin atender/Simulaciones») + «Filtros avanzados». La maqueta tiene una sola fila de chips con conteos (`Todas 7`, `Críticas 3`, `Sin atender 6`, `Mías N`, `Simulaciones 1`). Lo demás va a la vista «Histórico» (R2).
8. El encabezado «Apertura en Hora de México» sobra.
9. Fila: el ID es el UUID completo y parte la línea. Muestra un ID corto en mono (p. ej. los primeros 8 caracteres) y la antigüedad en una sola línea (`hace 3 h` no debe partirse; formato tipo `18:42` o `3 h 05 m`).
10. El título de la fila es el `alertType` crudo (`TEMP_HIGH`). Usa el nombre legible del catálogo de #12 («Temperatura alta» o equivalente). Lo mismo en el título del detalle.
11. Falta la línea «dispositivo · envío · tipo» con ese formato, y la fecha suelta «2026-12-08» al final de la fila sobra.

## Detalle
12. «Volver al listado» centrado arriba no existe en la maqueta de escritorio; en la consola de una pantalla no hace falta (consérvalo solo en anchos chicos si R8 lo necesita).
13. Textos duplicados: «Abierta · Hora de México» y «Severidad: Crítica» repiten lo que ya dicen la etiqueta `.sev` y el estado de la cabecera del detalle. Quítalos.
14. «Tiempo sin cerrar»: valor tipo `18:42` (o `3 h 00 m`) y nota «Excede la meta de atención [30 min]» / «Dentro de la meta». Hoy dice «hace 180 min» y «meta [30 min]».
15. Las tres tarjetas (Lectura, Tiempo sin cerrar, Estado en Tive) van en una sola fila de 3 en escritorio.
16. Falta la tarjeta «Ubicación» dentro del detalle. Hoy la ubicación está en la columna de contexto, encima del mapa.
17. «Protocolo sugerido / Meta de atención / 0 de 1 pasos» como texto suelto. En la maqueta es una tarjeta «Protocolo · <tipo>» con contador a la derecha, barra de progreso de 4 px y checklist; al lado la tarjeta «Observaciones del operador».

## Contexto
18. El mapa ocupa la tarjeta completa con la ubicación encima. Maqueta: mapa de 240 px con las coordenadas en una etiqueta abajo a la izquierda, «© OpenStreetMap» abajo a la derecha y debajo «Mapa del envío · Abrir mapa completo». El pin debe ser el punto pulsante del color de la severidad (anillos), no un círculo azul.
19. La «Bitácora» en línea de tiempo debe verse debajo del mapa en la misma columna.

## Pie
20. Verifica que el pie «En vivo (SSE) · último evento HH:MM:SS · hora de México · Voz: … · Atajos J K A C /» esté visible y con ese formato.

Revisa también `main-claro`, `analitica-*`, `admin-*` y `login-*` con el mismo criterio: **etiquetas, jerarquía, espaciados y componentes iguales a la maqueta**. Regenera las capturas y compara otra vez antes de dar por terminado.

## Segunda revisión del leader (captura tras 42a5e1f)

Mucho mejor: KPIs, tarjetas, protocolo, observaciones, mapa con pin de severidad y bitácora ya siguen la maqueta. Pendiente:

A. **Cabecera en una sola fila a 1440 px**: hoy la navegación se parte en 2 líneas («Modo muro» abajo), «Actualizar» y el tema caen bajo el webhook, «Gestor de Incidencias», «Vista pública · solo lectura» e «Iniciar sesión» se parten en dos líneas. Usa `white-space: nowrap` y reduce el gap; todo cabe en 1440 px como en la maqueta.
B. **Punto 3 sin hacer**: los botones de modo de audio («Todas / Críticas y relevantes / Solo críticas / Silenciada», «Activar audio», «Bitácora de avisos») siguen dentro de la cola y duplican el selector «Voz» de la cabecera. Deja solo el selector de la cabecera; la activación por gesto y la bitácora de avisos pueden ir en un pequeño menú o disclosure junto a él (mantén los tests de #13, actualizando selectores si hace falta).
C. **Punto 7 sin hacer**: la cola sigue con dos filas de chips más «Filtros avanzados». En la consola debe quedar una sola fila de chips con conteos (`Todas N`, `Críticas N`, `Sin atender N`, `Mías N`, `Simulaciones N`). Los filtros de estado y avanzados viven en la vista «Histórico».
D. **Punto 12**: «Volver al listado» sigue arriba del detalle en escritorio. Ocúltalo a partir de 1280 px.
E. **Lista cruda debajo del detalle**: «Estado / open / Apertura / … / Dispositivo / dev-a» es una `<dl>` sin estilo con valores crudos (`open`). Quítala o intégrala en las tarjetas existentes con etiquetas legibles.
F. **Fila de la cola**: «Abierta Sin atender» repite el estado; deja solo «Sin atender» / «En progreso · <persona>». La fecha «2026-12-08» al final de la fila sobra: la antigüedad ya está arriba.
G. **Bitácora**: «Apertura · TEMP_HIGH» muestra el tipo crudo; usa el nombre legible del catálogo.
H. **Tiempo sin cerrar**: «3:00» para 3 horas se lee como 3 minutos. Usa `3 h 00 m` cuando pase de 60 min (y `mm:ss` debajo de una hora), igual en «Más antigua sin atender».

## Tercera revisión del leader (captura `main-oscuro.png` tras aa3b774)

Ya se parece mucho a la maqueta: cabecera en una fila, chips con «Mías», sin «Volver al listado», sin `<dl>`, mapa con pin de severidad, bitácora y pie visibles. Quedan:

I. **`3 h 00 m` sigue partiéndose** en el KPI «Más antigua sin atender» y en la tarjeta «Tiempo sin cerrar» (`3 h 00` / `m`). Falta `white-space: nowrap` en el valor (o bajar la fuente cuando pasa de una hora).
J. **Conteos pegados a la etiqueta** en los chips: «Todas2», «Críticas2», «Sin atender1», «Simulaciones0». En la maqueta van separados (`Todas 7`) y el número en mono `--muted`.
K. **Bloque suelto bajo el detalle**: «Fases de la alerta», «Inicia sesión para atender o resolver.», «Temperatura», «Última lectura…» y la gráfica uPlot van como texto plano sin tarjeta, debajo de Protocolo/Observaciones. La maqueta no los tiene ahí: las fases ya están en la Bitácora (quítalas) y la gráfica, si se conserva, debe ir en una tarjeta «Lecturas» con el mismo estilo que las demás (eje sin `:00:13` cortado).
L. Atribución duplicada: «© OpenStreetMap» dentro del mapa y además «OpenStreetMap contributors» bajo «Mapa del envío». Basta una.
