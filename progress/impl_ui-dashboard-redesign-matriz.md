# Implementación de #25 · Fase 4 · Matriz y color

14 de diciembre de 2026. Rama `TIV-25-fase-4`.

## Cambios y pruebas

- `3ae8764` modifica `apps/web/tests/ui-redesign-b.spec.ts` para R32, R33 y R37. La ruta simulada de incidencias se acota a las peticiones de cola con límite de 25 y a los estados paginados. El generador llega a la página 2 mediante los botones de la interfaz. Reutiliza la comprobación de axe y ancho de los demás estados.
- `c5b8668` ajusta la expectativa R21 de `apps/web/tests/ui-dashboard-redesign.spec.ts` para mostrar la página en una cola con cursor.
- `30b82b9` aplica R48–R50 en `apps/web/src/app.css` y `apps/web/src/pages/Wall.svelte`. El acceso y el tablero comparten `.brand-mark`. El muro mantiene su tamaño propio. Las gráficas de lecturas y de incidencias usan ya los tokens de línea y relleno. Las pruebas del mismo archivo de R21 cubren temas, persistencia, TM, acción primaria, enlace, foco de teclado, gráfica y contraste.
- `a5dd876` documenta la trazabilidad. `ef09820` aporta [el ajuste propuesto de #22](../specs/ui-dashboard-redesign/ajuste-propuesto-22.md) para decisión posterior del humano.

## Verificación específica

1. Con el tablero anterior, el recuento de R37 señaló exactamente 12 ausencias y R33 mostró «4 en lista» por concatenación. Los cuatro casos de R48–R50 fallaron con los colores anteriores y la ausencia de los dos tokens TM.
2. Tras reconstruir la aplicación, pasaron los 14 casos seleccionados de R1, R2, R3, R19, R33 y R48–R50. Ambos temas conservan 4,92:1 en TM. El reflujo a 320 px usa una ventana de ese ancho en Guardia · Histórico y una cola de ese ancho en Monitoreo e Histórico de escritorio, porque a 480 px o menos Guardia sustituye a Monitoreo y su pestaña Alertas carece de paginación.
3. Los cuatro casos `R37 (#25): parte B, página 2` pasaron con las 12 capturas nuevas. La comparación de la carpeta con los 164 nombres pasó por separado. Ambas partes del generador se vuelven a ejecutar en la entrega integrada.
4. Pasaron ambos R21 y los casos seleccionados de R32, R35, R36 y reserva de espacio de R34. La medición de CLS de R34 coincidió con otra compilación y no encontró los KPI de Analítica. Se repitió sobre una copia aislada del build y pasó, sin cambiar expectativas. Máximos de tres cargas por vista con límite 0,10.

| Ventana | Monitoreo | Detalle | Histórico | Analítica |
|---|---:|---:|---:|---:|
| 390 | 0,0546 | 0,0005 | 0,0272 | 0,0000 |
| 1440 | 0,0118 | 0,0171 | 0,0288 | 0,0117 |

El diff respecto a main deja intactos `apps/api` y `packages`. En `apps/web/src/lib` se incorporan el lector de color de #25, los dos módulos de cola y sus tests.

## Integración

El implementador de la entrega conjunta ejecuta `./init.sh` y registra los PNG de la matriz. Se detuvo la ejecución parcial independiente de A para evitar que dos suites escribieran el mismo archivo. Los resultados de este informe corresponden a los casos específicos. La revisión técnica y la aprobación visual humana se registran por separado.
