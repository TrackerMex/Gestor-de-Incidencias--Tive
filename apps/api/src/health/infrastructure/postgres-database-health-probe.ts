import { Pool } from 'pg';
import type { DatabaseHealthProbe } from '../domain/database-health-probe.ts';
import type { DatabaseStatus } from '../domain/database-status.ts';

export interface PostgresDatabaseHealthProbeOptions {
  readonly connectionString: string;
  /** Límite de conexión y de consulta, en ms. */
  readonly timeoutMs: number;
}

/** Adaptador Postgres del puerto DatabaseHealthProbe: ejecuta `SELECT 1`. */
export class PostgresDatabaseHealthProbe implements DatabaseHealthProbe {
  readonly #pool: Pool;

  constructor(options: PostgresDatabaseHealthProbeOptions) {
    this.#pool = new Pool({
      connectionString: options.connectionString,
      max: 2,
      connectionTimeoutMillis: options.timeoutMs,
      query_timeout: options.timeoutMs,
      idleTimeoutMillis: 10_000,
    });
    // Un cliente inactivo que pierde la conexión emite 'error' en el pool;
    // sin listener tumbaría el proceso. La siguiente comprobación dará "down".
    this.#pool.on('error', () => {});
  }

  async check(): Promise<DatabaseStatus> {
    try {
      await this.#pool.query('SELECT 1');
      return 'up';
    } catch {
      return 'down';
    }
  }

  async close(): Promise<void> {
    await this.#pool.end();
  }
}
