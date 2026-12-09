import { Pool } from 'pg';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { createDbClient } from '@/db/client.ts';
import { ConfigError, loadTiveConfig, loadTiveReadOnly } from '@/config/config.ts';
import { HttpTiveApiClient } from '@/tive-api/infrastructure/http-tive-api-client.ts';
import { defaultFetch, type FetchFn, type TiveClock } from '@/tive-api/infrastructure/tive-transport.ts';
import { dryRunOf } from '@/reconciliation/domain/reading-location-backfill.ts';
import { BackfillReadingLocations } from '@/reconciliation/application/backfill-reading-locations.use-case.ts';
import { DrizzleReadingLocationBackfillStore } from './drizzle-reading-location-backfill-store.ts';
import { GuardedTiveFetch } from './guarded-tive-fetch.ts';

/** Tope de `--max-requests` (R12). */
const MAX_REQUESTS_LIMIT = 500;

export interface BackfillArgs {
  readonly dryRun: boolean;
  readonly maxRequests: number | null;
}

/** `--dry-run` y `--max-requests=<1..500>`; el separador `--` se ignora. */
export function parseBackfillArgs(argv: readonly string[]): BackfillArgs | { readonly error: string } {
  let dryRun = false;
  let maxRequests: number | null = null;
  for (const arg of argv) {
    if (arg === '--') continue;
    if (arg === '--dry-run') {
      dryRun = true;
      continue;
    }
    const match = /^--max-requests=(.*)$/.exec(arg);
    if (match !== null) {
      const value = match[1] ?? '';
      const parsed = /^\d+$/.test(value) ? Number(value) : NaN;
      if (!Number.isInteger(parsed) || parsed < 1 || parsed > MAX_REQUESTS_LIMIT) {
        return { error: `--max-requests debe ser un entero de 1 a ${MAX_REQUESTS_LIMIT}` };
      }
      maxRequests = parsed;
      continue;
    }
    return { error: `argumento no reconocido (se admiten --dry-run y --max-requests=<n>)` };
  }
  return { dryRun, maxRequests };
}

export interface BackfillCommandIo {
  readonly argv: readonly string[];
  readonly env: Readonly<Record<string, string | undefined>>;
  /** Una línea JSON con el plan o el resumen, sin coordenadas, direcciones, IDs ni credenciales. */
  readonly out: (line: string) => void;
  readonly err: (line: string) => void;
  /** `fetch` real por defecto; los tests inyectan un transporte falso. */
  readonly fetchFn?: FetchFn;
  readonly clock?: TiveClock;
}

/**
 * Comando `readings:backfill-locations` (#24, R11–R13). Códigos de salida: `0` todo bien, `1`
 * configuración, guardas o error, `2` resultado `partial` o `budget_exhausted`. `--dry-run` solo lee
 * la base: no carga la configuración de Tive ni crea el cliente, así que no puede contactar con Tive.
 */
export async function runBackfillReadingLocations(io: BackfillCommandIo): Promise<number> {
  const args = parseBackfillArgs(io.argv);
  if ('error' in args) {
    io.err(args.error);
    return 1;
  }
  const connectionString = io.env.DATABASE_URL?.trim() ?? '';
  if (connectionString === '') {
    io.err('DATABASE_URL es obligatoria y no está definida');
    return 1;
  }

  if (args.dryRun) {
    const pool = new Pool({ connectionString });
    try {
      const plan = await new DrizzleReadingLocationBackfillStore(createDbClient(pool)).planPending();
      io.out(JSON.stringify({ mode: 'dry-run', ...dryRunOf(plan) }));
      return 0;
    } catch {
      io.err('no se pudo leer el plan del relleno');
      return 1;
    } finally {
      await pool.end();
    }
  }

  // Guardas de R12, antes de crear el cliente y de cualquier petición.
  let readOnly: boolean;
  try {
    readOnly = loadTiveReadOnly(io.env);
  } catch {
    readOnly = false;
  }
  if (!readOnly) {
    io.err('el relleno exige TIVE_READ_ONLY=true');
    return 1;
  }
  if (args.maxRequests === null) {
    io.err(`el relleno exige --max-requests=<n>, un entero de 1 a ${MAX_REQUESTS_LIMIT}`);
    return 1;
  }
  let config;
  try {
    config = loadTiveConfig(io.env);
  } catch (error) {
    io.err(error instanceof ConfigError ? error.message : 'configuración de Tive inválida');
    return 1;
  }

  const guard = new GuardedTiveFetch({
    baseUrl: config.baseUrl,
    maxRequests: args.maxRequests,
    fetchFn: io.fetchFn ?? defaultFetch,
  });
  // Cliente propio, con su cuota y su token: no es el de la API en marcha.
  const tive = new HttpTiveApiClient({
    config: { ...config, readOnly: true },
    fetchFn: guard.fetch,
    ...(io.clock === undefined ? {} : { clock: io.clock }),
  });
  const pool = new Pool({ connectionString });
  try {
    const summary = await new BackfillReadingLocations({
      tive,
      store: new DrizzleReadingLocationBackfillStore(createDbClient(pool)),
      budget: guard,
    }).execute();
    io.out(
      JSON.stringify({
        mode: 'run',
        ...summary,
        httpStatuses: guard.httpStatuses(),
        rejectedRequests: guard.rejected(),
      }),
    );
    if (guard.rejected() > 0) return 1;
    return summary.status === 'ok' ? 0 : 2;
  } catch {
    // Mensaje genérico: nunca el detalle de Tive, de la base ni las credenciales.
    io.err('no se pudo completar el relleno de ubicaciones');
    return 1;
  } finally {
    await pool.end();
  }
}

const invokedAsScript =
  process.argv[1] !== undefined && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);

if (invokedAsScript) {
  process.exitCode = await runBackfillReadingLocations({
    argv: process.argv.slice(2),
    env: process.env,
    out: (line) => process.stdout.write(`${line}\n`),
    err: (line) => process.stderr.write(`${line}\n`),
  });
}
