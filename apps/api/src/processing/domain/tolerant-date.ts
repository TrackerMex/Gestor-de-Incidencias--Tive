const NAIVE_DATETIME = /^(\d{4})-(\d{2})-(\d{2})[T ](\d{2}):(\d{2})(?::(\d{2})(?:\.(\d+))?)?$/;

/**
 * Parser tolerante de fechas (R5): epoch de 13 dígitos (ms) y de 10 (s),
 * ISO-8601 con `Z`, con `+00:00`, sin sufijo (asume UTC) y fracciones
 * largas; `0001-01-01T00:00:00` y `1970-01-01T00:00:00Z` incluidos.
 * Devuelve `null` en vez de lanzar ante lo no parseable.
 */
export function parseTolerantDate(value: unknown): Date | null {
  if (typeof value === 'number') {
    if (!Number.isFinite(value)) return null;
    return fromEpoch(value);
  }
  if (typeof value !== 'string') return null;
  const text = value.trim();
  if (text === '') return null;
  if (/^-?\d+$/.test(text)) {
    const num = Number(text);
    if (!Number.isSafeInteger(num)) return null;
    return fromEpoch(num);
  }
  const naive = NAIVE_DATETIME.exec(text);
  if (naive !== null) {
    const [, y, mo, d, h, mi, s = '00', frac = ''] = naive;
    const ms = `${(frac + '000').slice(0, 3)}`;
    return new Date(`${y}-${mo}-${d}T${h}:${mi}:${s}.${ms}Z`);
  }
  const parsed = new Date(text);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
}

const fromEpoch = (num: number): Date | null => {
  if (!Number.isInteger(num)) return null;
  const abs = Math.abs(num);
  if (abs >= 1_000_000_000_000) return new Date(num);
  if (abs >= 1_000_000_000) return new Date(num * 1000);
  return null;
};
