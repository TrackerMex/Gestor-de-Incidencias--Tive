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

/** Inicio del día civil MX como ISO UTC (`YYYY-MM-DD` → `T06:00:00Z` en invierno). */
export function mxDayStartUtc(day: string): string {
  const [y, m, d] = day.split('-').map(Number);
  let guess = Date.UTC(y ?? 1970, (m ?? 1) - 1, d ?? 1, 12, 0, 0);
  const wall = new Intl.DateTimeFormat('en-US', {
    timeZone: MX_ZONE,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false,
  });
  for (let i = 0; i < 3; i += 1) {
    const parts = Object.fromEntries(wall.formatToParts(new Date(guess)).map((p) => [p.type, p.value]));
    const wallMs = Date.UTC(
      Number(parts['year']),
      Number(parts['month']) - 1,
      Number(parts['day']),
      Number(parts['hour']) % 24,
      Number(parts['minute']),
      Number(parts['second']),
    );
    guess += Date.UTC(y ?? 1970, (m ?? 1) - 1, d ?? 1, 0, 0, 0) - wallMs;
  }
  return new Date(guess).toISOString();
}

/** Fin del día civil MX como ISO UTC (inicio del día siguiente menos 1 ms). */
export function mxDayEndUtc(day: string): string {
  const start = new Date(mxDayStartUtc(day)).getTime();
  return new Date(start + 86_400_000 - 1).toISOString();
}
