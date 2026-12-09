import type { DatabaseHealthProbe } from '@/health/domain/database-health-probe.ts';
import type { DatabaseStatus, HealthReport } from '@/health/domain/database-status.ts';

export interface CheckHealthOptions {
  /** Tiempo máximo de la comprobación de la base antes de darla por caída (R6). */
  readonly timeoutMs: number;
}

/**
 * Caso de uso: comprueba la salud de la base. Cualquier fallo o expiración
 * del timeout se traduce a "down"; nunca propaga errores del puerto (R5, R6).
 */
export class CheckHealth {
  readonly #probe: DatabaseHealthProbe;
  readonly #timeoutMs: number;

  constructor(probe: DatabaseHealthProbe, options: CheckHealthOptions) {
    this.#probe = probe;
    this.#timeoutMs = options.timeoutMs;
  }

  async execute(): Promise<HealthReport> {
    let timer: ReturnType<typeof setTimeout> | undefined;
    const timeout = new Promise<DatabaseStatus>((resolve) => {
      timer = setTimeout(() => resolve('down'), this.#timeoutMs);
    });
    const check = this.#probe.check().catch((): DatabaseStatus => 'down');
    try {
      return { database: await Promise.race([check, timeout]) };
    } finally {
      clearTimeout(timer);
    }
  }
}
