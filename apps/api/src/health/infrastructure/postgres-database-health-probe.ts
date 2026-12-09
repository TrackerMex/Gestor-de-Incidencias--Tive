import { Pool } from 'pg';
import type { DatabaseHealthProbe } from '@/health/domain/database-health-probe.ts';
import type { DatabaseStatus } from '@/health/domain/database-status.ts';

export interface PostgresDatabaseHealthProbeOptions {
  readonly connectionString: string;
  /** Límite de conexión y de consulta, en ms. */
  readonly timeoutMs: number;
}

/** Adaptador Postgres del puerto DatabaseHealthProbe: ejecuta `SELECT 1`. */
export class PostgresDatabaseHealthProbe implements DatabaseHealthProbe {
  readonly #pool: Pool;

  constructor(options: PostgresDatabaseHealthProbeOptions) {
    // Fallar rápido: con URL vacía pg usaría las credenciales por defecto
    // (sin password) y, si hay un Postgres alcanzable, el fallo de
    // autenticación deja un socket vivo que `Pool.end()` no destruye y
    // cuelga el proceso ~60 s (R13). En producción `loadConfig` ya rechaza
    // la URL vacía; aquí evitamos abrir el pool para no dejar handles vivos.
    if (!options.connectionString || options.connectionString.trim() === '') {
      throw new Error('PostgresDatabaseHealthProbe: connectionString es obligatoria y no puede estar vacía');
    }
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
