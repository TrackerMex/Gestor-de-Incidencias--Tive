import type { AnalyticsPeriod, AnalyticsRange } from './analytics-types.ts';
import { InvalidAnalyticsInputError } from './analytics-errors.ts';

const MX_ZONE = 'America/Mexico_City';
const MAX_RANGE_MS = 90 * 24 * 3600_000;

const civilParts = new Intl.DateTimeFormat('en-CA', {
  timeZone: MX_ZONE,
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
});

const hourParts = new Intl.DateTimeFormat('en-CA', {
  timeZone: MX_ZONE,
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
  hour: '2-digit',
  hourCycle: 'h23',
});

const wallParts = new Intl.DateTimeFormat('en-US', {
  timeZone: MX_ZONE,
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

/** Etiqueta `YYYY-MM-DD HH:00` del cubo horario en `America/Mexico_City` (R4). */
export function mxHourLabel(hourUtc: Date): string {
  const parts = Object.fromEntries(
    hourParts.formatToParts(hourUtc).map((part) => [part.type, part.value]),
  );
  return `${parts['year']}-${parts['month']}-${parts['day']} ${parts['hour']}:00`;
}

/** Parte civil (y/m/d) de un instante en `America/Mexico_City`. */
function civilOf(date: Date): { y: number; m: number; d: number } {
  const parts = asRecord(date, civilParts);
  return { y: parts['year'] ?? 1970, m: parts['month'] ?? 1, d: parts['day'] ?? 1 };
}

/**
 * Medianoche del día civil MX como instante UTC (iterativo: correcto en días
 * de 23 h y 25 h porque converge contra la hora local observada).
 */
function mxMidnightUtc(y: number, m: number, d: number): Date {
  let guess = Date.UTC(y, m - 1, d, 12, 0, 0);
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
    guess += Date.UTC(y, m - 1, d, 0, 0, 0) - wallMs;
  }
  return new Date(guess);
}

/** Suma días civiles (aritmética sobre la fecha civil: inmune al horario). */
function addCivilDays(civil: { y: number; m: number; d: number }, days: number): { y: number; m: number; d: number } {
  const shifted = new Date(Date.UTC(civil.y, civil.m - 1, civil.d) + days * 86_400_000);
  return { y: shifted.getUTCFullYear(), m: shifted.getUTCMonth() + 1, d: shifted.getUTCDate() };
}

export interface ResolvePeriodInput {
  readonly period?: string;
  readonly from?: string;
  readonly to?: string;
  readonly now?: Date;
}

/** Resuelve el rango UTC del periodo; los días se calculan en `America/Mexico_City` (R1). */
export function resolveAnalyticsRange(input: ResolvePeriodInput): AnalyticsRange {
  const now = input.now ?? new Date();
  if (input.from !== undefined || input.to !== undefined) {
    if (input.from === undefined || input.to === undefined) {
      throw new InvalidAnalyticsInputError('rango incompleto');
    }
    const fromTime = Date.parse(input.from);
    const toTime = Date.parse(input.to);
    if (Number.isNaN(fromTime) || Number.isNaN(toTime)) {
      throw new InvalidAnalyticsInputError('rango inválido');
    }
    const from = new Date(fromTime);
    const to = new Date(toTime);
    if (!(from.getTime() < to.getTime())) throw new InvalidAnalyticsInputError('rango inválido');
    if (to.getTime() - from.getTime() > MAX_RANGE_MS) throw new InvalidAnalyticsInputError('rango demasiado amplio');
    return { from, to, period: 'custom' };
  }
  const raw = input.period ?? '7d';
  if (raw !== 'today' && raw !== '7d' && raw !== '30d') {
    throw new InvalidAnalyticsInputError('period inválido');
  }
  const period = raw as AnalyticsPeriod;
  const days = period === 'today' ? 0 : period === '7d' ? 6 : 29;
  const today = civilOf(now);
  const start = addCivilDays(today, -days);
  const end = addCivilDays(today, 1);
  return {
    from: mxMidnightUtc(start.y, start.m, start.d),
    to: mxMidnightUtc(end.y, end.m, end.d),
    period,
  };
}
