/** Formato de presentación en America/Mexico_City (R7, R8). La API sigue en UTC. */

export const MX_ZONE = 'America/Mexico_City';
export const MX_LABEL = 'Hora de México';

const dateTime = new Intl.DateTimeFormat('es-MX', {
  timeZone: MX_ZONE,
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
  second: '2-digit',
  hour12: false,
});

/** `YYYY-MM-DD HH:mm:ss` en México (tooltip, resumen y fechas del detalle). */
export function formatMxDateTime(iso: string): string {
  const parts = Object.fromEntries(
    dateTime.formatToParts(new Date(iso)).map((p) => [p.type, p.value]),
  );
  return `${parts['year']}-${parts['month']}-${parts['day']} ${parts['hour']}:${parts['minute']}:${parts['second']}`;
}

/** Fecha corta `YYYY-MM-DD` en México (lista). */
export function formatMxDate(iso: string): string {
  return formatMxDateTime(iso).slice(0, 10);
}
