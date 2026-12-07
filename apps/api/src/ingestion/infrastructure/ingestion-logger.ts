import type { IngestionLogger } from '../domain/ingestion-log.ts';

/**
 * Registro a stdout con la lista cerrada de campos (R10): solo `receiptId`
 * cuando existe, categoría controlada y código HTTP. El tipo
 * `IngestionLogEntry` impide añadir payload, firma, secretos o excepciones.
 */
export function createStdoutIngestionLogger(): IngestionLogger {
  return {
    log: (entry) => {
      process.stdout.write(
        `${JSON.stringify({
          receiptId: entry.receiptId,
          category: entry.category,
          httpStatus: entry.httpStatus,
        })}\n`,
      );
    },
  };
}
