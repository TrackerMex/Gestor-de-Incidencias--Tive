# Auditoría de presets de Tive · fase 1

Usa esta herramienta para comprobar las asignaciones que Tive devuelve para cada cuenta. Se ejecuta por SSH en el servidor, desde la raíz del proyecto, con Node 26 y pnpm 12. No hace falta abrir un puerto ni arrancar el tablero, PostgreSQL o el worker.

## Preparar una consulta

Necesitas credenciales OAuth de cliente autorizadas por el titular de las cuentas. La herramienta lee `TIVE_CLIENT_ID` y `TIVE_CLIENT_SECRET` del entorno o del archivo local `.env`. El valor `change-me` detiene la ejecución antes de contactar a Tive. Deja `TIVE_ACCOUNT_ID` intacto.

### Archivo privado en el servidor

Para compartir la configuración entre sesiones del mismo usuario de Linux, guarda las dos variables en `~/.config/tive/auditoria.env`. Usa una asignación `NOMBRE=valor` por línea y permisos `600` en el archivo. El siguiente comando carga expresamente ese archivo y lista las cuentas en una terminal interactiva desde la raíz del proyecto. Las variables ya exportadas en el proceso tienen prioridad.

```bash
node --env-file="$HOME/.config/tive/auditoria.env" --import=./tooling/alias-hook.ts apps/api/src/verification/audit-presets.ts --list
```

Para auditar, sustituye `--list` por las opciones de selección de abajo. El script de pnpm solo carga el entorno y el archivo local `.env`.

### Variables temporales en una terminal

Para una sesión temporal en Bash, ejecuta los siguientes comandos en una terminal privada. Las entradas se leen sin eco. Evita registrar la sesión, activar trazas de shell o enviar estos valores por chat.

```bash
set +x
read -rs -p 'Client ID de Tive > ' TIVE_CLIENT_ID && printf '\n'
read -rs -p 'Client secret de Tive > ' TIVE_CLIENT_SECRET && printf '\n'
export TIVE_CLIENT_ID TIVE_CLIENT_SECRET
pnpm --silent --filter @tive/api audit:presets --list
```

La lista muestra el ID y el nombre en la terminal interactiva. Ejecutar sin argumentos produce el mismo listado. No se consultan dispositivos ni envíos durante ese paso. Si la salida no es interactiva, la herramienta evita imprimir nombres e identificadores.

Para auditar dos cuentas, sustituye los ejemplos por los IDs que aparecieron en el listado. Usa solo cuentas autorizadas. Puedes leer los IDs en variables para que no queden escritos en el historial. Los argumentos de un proceso pueden ser visibles para otros usuarios del servidor.

```bash
read -r -p 'Cuenta 1 > ' primera
read -r -p 'Cuenta 2 > ' segunda
pnpm --silent --filter @tive/api audit:presets --account "$primera" --account "$segunda"
```

Si conoces la cuenta de referencia, agrega `--reference "$primera"` a la invocación anterior. La referencia debe ser una de las cuentas válidas seleccionadas. Al terminar, limpia la sesión.

```bash
unset TIVE_CLIENT_ID TIVE_CLIENT_SECRET primera segunda
```

## Interpretar la salida

Busca en la ruta `~/tive-audit-…` indicada al terminar. Cada ejecución crea una carpeta privada y una subcarpeta por cuenta válida. Los alias A1, A2 siguen el orden de la primera aparición de cada cuenta válida. La terminal muestra su posición en la selección original. No se almacena una tabla de equivalencias. Una cuenta repetida se audita una vez. Si una cuenta no se pudo validar, su posición queda señalada y el informe de las demás advierte de la selección incompleta.

- `informe.md` resume los resultados, el alcance, los fallos y las trece preguntas del brief.
- `snapshot_presets.json` contiene el inventario de lista y detalle, reglas, conteos, comparación y evidencia por entidad. Un valor `null` indica un dato desconocido. Cero y falso son valores observados.
- `comparison.reference` indica si la referencia fue explícita, inferida, corresponde a otra cuenta o sigue sin resolver. La inferencia exige una única coincidencia de los diez nombres y listados completos. Ante empates o resultados parciales revisa las candidatas y confirma la cuenta antes de repetir con referencia explícita.
- Los códigos de `referenceName` siguen el orden P01 a P10 de la [tabla del diseño](../../specs/tive-alert-presets/design.md). Los alias de `presets` siguen el orden del listado de la cuenta. La comparación de P01 comprueba batería al 40 %, luz a 2 lux y conteos de cinco y seis destinatarios en lista y detalle donde haya evidencia.
- D1 es un dispositivo y S1.L1 el primer tramo del primer envío. Una lista vacía solo indica ausencia de asignación explícita en ese nivel. La cobertura de batería y luz se evalúa por separado. Una coincidencia parcial conserva la evidencia de las reglas resueltas.
- Las observaciones REST se cuentan por fuente y pueden solaparse. Para comprobar la entrega al gestor todavía hace falta un webhook real anonimizado. La lectura tampoco prueba si una escritura suma o reemplaza presets.

## Límites y fallos

La herramienta usa el origen fijo de Tive y OAuth. Solo se permiten lecturas tras la autenticación. Las consultas son secuenciales. Los informes indican GET con reintentos, GET compartidos del listado de cuentas y duración por cuenta. La autenticación queda fuera de esos conteos.

Se solicitan 50 filas por página y hasta 100 páginas por colección. Por cuenta se consultan detalles de los primeros 100 presets y alertas de los primeros 100 dispositivos y 100 envíos. El periodo de cada consulta de alertas cubre las 24 horas anteriores a su inicio en UTC. Se permiten 100 solicitudes por minuto por ruta y cuenta, 10 segundos por intento y 90 segundos por lectura paginada.

Revisa siempre `errors`. Un error de autenticación, permisos insuficientes, una página repetida, totales inconsistentes o un límite alcanzado impiden interpretar un resultado parcial como ausencia confirmada. Un envío sin ID público queda señalado y se omite la consulta de sus alertas. Conserva los informes en la carpeta privada y comparte únicamente la evidencia necesaria.
