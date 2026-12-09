/** Zona horaria de presentación y turnos (decisión 5 de #14). */
export const MEXICO_ZONE = 'America/Mexico_City';

const dayParts = new Intl.DateTimeFormat('en-CA', {
  timeZone: MEXICO_ZONE,
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
});

const wallParts = new Intl.DateTimeFormat('en-US', {
  timeZone: MEXICO_ZONE,
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
  second: '2-digit',
  hour12: false,
});

const asRecord = (date: Date, formatter: Intl.DateTimeFormat): Record<string, number> => {
  const out: Record<string, number> = {};
  for (const part of formatter.formatToParts(date)) {
    if (part.type !== 'literal') out[part.type] = Number(part.value);
  }
  return out;
};

/**
 * Medianoche de hoy en `America/Mexico_City` como instante UTC (inicio de
 * turno parametrizable de R2: el llamador puede pasar otro inicio).
 */
export function mexicoMidnightUtc(now: Date): Date {
  const civil = asRecord(now, dayParts);
  let guess = Date.UTC(civil['year'] ?? 1970, (civil['month'] ?? 1) - 1, civil['day'] ?? 1, 12, 0, 0);
  for (let i = 0; i < 3; i += 1) {
    const wall = asRecord(new Date(guess), wallParts);
    const wallMs = Date.UTC(
      wall['year'] ?? 1970,
      (wall['month'] ?? 1) - 1,
      wall['day'] ?? 1,
      (wall['hour'] ?? 0) % 24,
      wall['minute'] ?? 0,
      wall['second'] ?? 0,
    );
    guess += Date.UTC(civil['year'] ?? 1970, (civil['month'] ?? 1) - 1, civil['day'] ?? 1, 0, 0, 0) - wallMs;
  }
  return new Date(guess);
}

/** `YYYY-MM-DD HH:mm:ss` en hora de México para el `.xlsx` (R4). */
export function formatMxDateTime(value: Date | string): string {
  const date = typeof value === 'string' ? new Date(value) : value;
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat('es-MX', {
      timeZone: MEXICO_ZONE,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hour12: false,
    })
      .formatToParts(date)
      .map((part) => [part.type, part.value]),
  );
  return `${parts['year']}-${parts['month']}-${parts['day']} ${parts['hour']}:${parts['minute']}:${parts['second']}`;
}
