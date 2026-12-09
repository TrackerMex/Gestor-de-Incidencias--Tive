import { Hono } from 'hono';
import { randomUUID } from 'node:crypto';
import type { IngestionLogger } from '@/ingestion/domain/ingestion-log.ts';
import { saveReception, type SaveReceptionDeps } from '@/ingestion/application/save-reception.use-case.ts';
import { parseJsonObject, readCappedBody } from './request-body.ts';
import { verifyTiveSignature } from './tive-signature.ts';

export interface IngestionRouteDeps {
  /** Secreto del webhook; ausente o vacío deshabilita la ingesta (R3). */
  readonly secret: string | undefined;
  /** Límite del cuerpo en bytes (R11: 1 MiB). */
  readonly maxBodyBytes: number;
  readonly ports: SaveReceptionDeps;
}

/** Respuesta genérica: cuerpo fijo, sin detalles internos (R9, R10). */
const INGESTION_FAILED_BODY = '{"error":"ingestion_failed"}';

/**
 * `POST /webhooks/tive`: verifica firma, valida objeto JSON y confirma solo
 * después de guardar (primario o respaldo). Cuerpos vacíos salvo el 500.
 */
export function ingestionRoutes(deps: IngestionRouteDeps): Hono {
  return new Hono().post('/', async (c) => {
    const receivedAt = new Date();
    const log: IngestionLogger = deps.ports.log;
    if (deps.secret === undefined || deps.secret === '') {
      log.log({ category: 'disabled', httpStatus: 503 });
      return new Response(null, { status: 503 });
    }
    const read = await readCappedBody(c.req.raw, deps.maxBodyBytes);
    if (!read.ok) {
      if (read.reason === 'too_large') {
        log.log({ category: 'rejected_limit', httpStatus: 413 });
        return new Response(null, { status: 413 });
      }
      log.log({ category: 'rejected_validation', httpStatus: 400 });
      return new Response(null, { status: 400 });
    }
    if (
      !verifyTiveSignature({
        secret: deps.secret,
        header: c.req.header('x-tive-signature') ?? null,
        rawBody: read.bytes,
      })
    ) {
      log.log({ category: 'rejected_auth', httpStatus: 401 });
      return new Response(null, { status: 401 });
    }
    if (!parseJsonObject(read.bytes).ok) {
      log.log({ category: 'rejected_validation', httpStatus: 400 });
      return new Response(null, { status: 400 });
    }
    try {
      await saveReception({ receiptId: randomUUID(), receivedAt, rawBody: read.bytes }, deps.ports);
      return new Response(null, { status: 200 });
    } catch {
      // Cualquier fallo aquí es BothDestinationsFailedError del caso de uso;
      // el cuerpo es fijo para no filtrar detalles internos (R9, R10).
      return new Response(INGESTION_FAILED_BODY, {
        status: 500,
        headers: { 'content-type': 'application/json' },
      });
    }
  });
}
