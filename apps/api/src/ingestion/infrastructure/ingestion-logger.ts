import type { IngestionLogger } from '@/ingestion/domain/ingestion-log.ts';

/**
 * Registro a stdout con la lista cerrada de campos (R10): solo `receipt_id`
 * cuando existe, categoría controlada y código HTTP. El tipo
 * `IngestionLogEntry` impide añadir payload, firma, secretos o excepciones.
 */
export function createStdoutIngestionLogger(): IngestionLogger {
  return {
    log: (entry) => {
      process.stdout.write(
        `${JSON.stringify({
          receipt_id: entry.receipt_id,
          category: entry.category,
          httpStatus: entry.httpStatus,
        })}\n`,
      );
    },
  };
}
