const DAY_MS = 24 * 3600 * 1000;
const MAX_RANGE_MS = 7 * DAY_MS;
const UTC_Z = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d+)?Z$/;

const parseUtcZ = (value: string): Date | null => {
  if (!UTC_Z.test(value)) return null;
  const time = Date.parse(value);
  return Number.isNaN(time) ? null : new Date(time);
};

export interface TelemetryWindowInput {
  readonly from?: string;
  readonly to?: string;
}

/**
 * Resuelve la ventana efectiva de telemetría (R5): ambos extremos o ninguno;
 * por defecto 24 h hasta `closedAt` o hasta `now`. El rango es `(from, to]`,
 * con `from < to` y hasta siete días. Devuelve null si es inválido (R6).
 */
export function resolveTelemetryWindow(
  input: TelemetryWindowInput,
  ctx: { closedAt: Date | null; now: Date },
): { from: Date; to: Date } | null {
  const { from, to } = input;
  if ((from === undefined) !== (to === undefined)) return null;
  if (from !== undefined && to !== undefined) {
    const fromDate = parseUtcZ(from);
    const toDate = parseUtcZ(to);
    if (fromDate === null || toDate === null) return null;
    if (fromDate.getTime() >= toDate.getTime()) return null;
    if (toDate.getTime() - fromDate.getTime() > MAX_RANGE_MS) return null;
    return { from: fromDate, to: toDate };
  }
  const end = ctx.closedAt ?? ctx.now;
  return { from: new Date(end.getTime() - DAY_MS), to: end };
}
