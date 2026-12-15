---
feature: "tive-alert-presets"
status: approved        # draft | approved
tags: [harness, spec]
---

# Diseño — [[tive-alert-presets]]

> Ver [[requirements]] para los requisitos que este diseño implementa y
> [[../../docs/architecture|architecture]] para las reglas de capas del proyecto.

## Decisiones técnicas

- **Entrada y aislamiento (R1–R3).** CLI local separada del servidor y del worker. Admite selección repetible por ID, sin comodines ni cuenta implícita. La referencia opcional debe pertenecer a la selección válida. Solo la vista interactiva de cuentas expone nombres e IDs. Reutilizar OAuth con `TIVE_CLIENT_ID` y `TIVE_CLIENT_SECRET`, sin reescribir `.env` ni usar el selector que guarda `TIVE_ACCOUNT_ID`.
- **Transporte (R3–R4).** Sobre el origen de Tive, permitir POST solo para `/authenticate` y GET para `/Accounts`, `/AlertPresets`, `/Devices`, `/Shipments`, detalles de estas tres últimas colecciones y sus alertas de dispositivo o envío. Sin redirecciones ni enlaces arbitrarios. Usar el ID público para el detalle del envío. Paginar según cada contrato, con `PageNumber` y `PageSize` en presets. Detectar páginas repetidas, acotar tiempo, páginas y reintentos por 429, respetar la espera indicada y registrar los límites aplicados. Un fallo de detalle o cuenta no cancela otras lecturas independientes. Distinguir un resultado vacío de uno parcial o inaccesible.
- **Comparación (R5–R6).** Usar el par cuenta e ID para relaciones. Si no hay referencia explícita, contar por cuenta los nombres distintos coincidentes. Usar como referencia inferida solo la única cuenta con diez coincidencias entre inventarios completos de toda la selección. Ante ambigüedad, presentar conteos por alias y permitir confirmar la referencia en otra ejecución. Comparar nombres exactos solo en memoria con la referencia del 14 de diciembre de 2026, en el orden de la tabla siguiente. La coincidencia de nombre no prueba igualdad de ID. Comparar el primer preset con batería inferior al 40 %, luz de 2 lux indicada en lista, cinco destinatarios en lista y seis en detalle. Desglosar usuarios y externos solo cuando la fuente lo permita. Conservar diferencias sin inferir unidades ni causas.

| Alias | Nombre de referencia |
|---|---|
| P01 | Alerta Luz y Batería |
| P02 | NOTIFICACIONES OMNI |
| P03 | Patio Blvd Universidad |
| P04 | Patio Carr. Colombia |
| P05 | Patio Lib. Noreste |
| P06 | Patio Olympic |
| P07 | Patio Piedras Negras |
| P08 | Puerto LZC |
| P09 | Resguardo Kansas (Tren) |
| P10 | Salidas y Llegadas |

- **Cobertura (R7–R8).** Resolver cada ID en la misma cuenta. Un arreglo vacío solo indica que no hay IDs explícitos. Un campo ausente, nulo o inválido queda desconocido. Evaluar batería baja con `BatteryPowerMin` y luz con `LightChanges` o `SmartLight` cuando el contrato confirme el tipo. Conservar restricciones por etapa y excluir activadores explícitamente deshabilitados. Cada entidad cuenta una sola vez por tipo dentro de su nivel. Mostrar el denominador inspeccionado y señalar listados parciales. No atribuir al dispositivo una regla del tramo.
- **Origen (R9).** Contar observaciones por fuente, sin sumar fuentes como eventos únicos. Las muestras anonimizadas de `docs/payloads/rest/` ilustran asignaciones y alertas. Una muestra local simulada no confirma el contenido de un webhook real.
- **Salida (R10).** Construir `snapshot_presets.json` e `informe.md` en un directorio local por ejecución y alias de cuenta, fuera del repositorio. Proyectar solo campos permitidos, con alias coherentes dentro del informe, sin tabla de equivalencias ni nombres libres. Usar códigos de error sanitizados. Registrar por pregunta evidencia y fuente o la razón por la que queda pendiente.

### Preguntas del brief, sección 8

1. ¿Coinciden nombres e IDs entre plataforma y API?
2. ¿Existen asignaciones predeterminadas si se omite el campo?
3. ¿Actualizar un envío suma o reemplaza presets?
4. ¿Agregar presets a un dispositivo suma o reemplaza?
5. ¿Dónde se leen las asignaciones de dispositivo?
6. ¿El webhook real incluye el ID del preset?
7. ¿Qué representan las salidas de resguardo y puerto y qué admite la API?
8. ¿Qué campo y unidad representan el umbral de luz?
9. ¿Qué valores tienen las dos opciones de notificación del primer preset?
10. ¿Qué explica la diferencia de destinatarios entre lista y detalle?
11. ¿Qué método y ruta documenta Tive para retirar asignaciones de dispositivo?
12. ¿Qué autenticación y límites de uso aplican?
13. ¿Qué rangos admite cada valor de activación?

## Archivos afectados

- `apps/api/src/tive-api/domain/` define los contratos y las reglas puras de clasificación.
- `apps/api/src/verification/application/` coordina las lecturas mediante puertos y prepara los resultados por cuenta.
- `apps/api/src/tive-api/infrastructure/` adapta OAuth, HTTP y paginación.
- `apps/api/src/verification/` compone la CLI y la salida local. Los tests usan transporte, reloj, archivos y datos simulados, sin red, secretos reales ni base de datos.
- `docs/tive/` documenta ejecución, límites y lectura de resultados.

## Alternativas descartadas

- Reutilizar el selector persistente alteraría el contexto operativo.
- Equiparar inventario, asignación y entrega ocultaría las diferencias entre configuración y evidencia de ejecución.
