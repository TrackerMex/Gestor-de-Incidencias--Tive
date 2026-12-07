import { createHmac, timingSafeEqual } from 'node:crypto';

const TIMESTAMP_RE = /^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}Z$/;
const BASE64_RE = /^[A-Za-z0-9+/]+={0,2}$/;

export interface TiveSignatureInput {
  readonly secret: string;
  /** Valor de `x-tive-signature` o null si falta. */
  readonly header: string | null;
  /** Bytes originales del cuerpo, sin convertir. */
  readonly rawBody: Uint8Array;
}

/**
 * Verifica `x-tive-signature` sobre los bytes recibidos (R1): el encabezado
 * debe tener formato `t=<timestamp>,v1=<hash Base64>` con timestamp UTC
 * `YYYY-MM-DD HH:mm:ssZ`, y `v1` debe igualar el HMAC-SHA256 de
 * `t + '.' + rawBody` con el secreto en UTF-8. Comparación en tiempo
 * constante; cualquier desvío devuelve false sin lanzar.
 */
export function verifyTiveSignature({ secret, header, rawBody }: TiveSignatureInput): boolean {
  if (header === null || secret === '') return false;
  const match = /^t=([^,]+),v1=([^,]+)$/.exec(header);
  if (match === null) return false;
  const timestamp = match[1] ?? '';
  const provided = match[2] ?? '';
  if (!TIMESTAMP_RE.test(timestamp)) return false;
  if (!BASE64_RE.test(provided) || provided.length % 4 !== 0) return false;
  let providedBytes: Buffer;
  try {
    providedBytes = Buffer.from(provided, 'base64');
  } catch {
    return false;
  }
  if (providedBytes.length !== 32) return false;
  // R1 exige igualdad con el Base64 del HMAC: rechazar representaciones no
  // canónicas (p. ej. bits de relleno no nulos) aunque decodifiquen igual.
  if (providedBytes.toString('base64') !== provided) return false;
  const expected = createHmac('sha256', Buffer.from(secret, 'utf8'))
    .update(Buffer.from(`${timestamp}.`))
    .update(rawBody)
    .digest();
  return timingSafeEqual(expected, providedBytes);
}
