export interface OperationsCursor {
  readonly occurredAt: string;
  readonly id: string;
}

/** Cursor opaco sobre (occurred_at DESC, id DESC) para la bitácora. */
export function encodeOperationsCursor(cursor: OperationsCursor): string {
  return Buffer.from(JSON.stringify(cursor), 'utf8').toString('base64url');
}

/** Devuelve null si el cursor está corrupto o mal formado. */
export function decodeOperationsCursor(raw: string): OperationsCursor | null {
  try {
    const parsed = JSON.parse(Buffer.from(raw, 'base64url').toString('utf8')) as Record<string, unknown>;
    if (typeof parsed['occurredAt'] !== 'string' || Number.isNaN(Date.parse(parsed['occurredAt']))) return null;
    if (typeof parsed['id'] !== 'string' || parsed['id'] === '') return null;
    return { occurredAt: parsed['occurredAt'], id: parsed['id'] };
  } catch {
    return null;
  }
}
