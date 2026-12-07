// Raíz de composición: único punto que conoce todas las capas.
import { Pool } from 'pg';
import { serve } from '@hono/node-server';
import { createApp } from './app.ts';
import { ConfigError, loadConfig, type Config } from './config/config.ts';
import { CheckHealth } from './health/application/check-health.use-case.ts';
import { PostgresDatabaseHealthProbe } from './health/infrastructure/postgres-database-health-probe.ts';
import { createDbClient } from './db/client.ts';
import { DrizzleReceiptStore } from './ingestion/infrastructure/drizzle-receipt-store.ts';
import { FileSpoolStore } from './ingestion/infrastructure/file-spool.ts';
import { createStdoutIngestionLogger } from './ingestion/infrastructure/ingestion-logger.ts';
import { runRecoveryLoop } from './ingestion/infrastructure/recovery-loop.ts';

let config: Config;
try {
  config = loadConfig(process.env);
} catch (error) {
  if (!(error instanceof ConfigError)) throw error;
  process.stderr.write(`Configuración inválida: ${error.message}\n`);
  process.exit(1);
}

const probe = new PostgresDatabaseHealthProbe({
  connectionString: config.databaseUrl,
  timeoutMs: config.healthDbTimeoutMs,
});
const checkHealth = new CheckHealth(probe, { timeoutMs: config.healthDbTimeoutMs });

// Pool propio de la ingesta: el plazo único cubre espera de conexión y consulta (R6 de #3).
const ingestionPool = new Pool({
  connectionString: config.databaseUrl,
  connectionTimeoutMillis: config.ingestion.dbTimeoutMs,
  statement_timeout: config.ingestion.dbTimeoutMs,
  max: 5,
});
const ingestionLog = createStdoutIngestionLogger();
const receiptStore = new DrizzleReceiptStore(createDbClient(ingestionPool));
const spoolStore = new FileSpoolStore(config.ingestion.spoolDir);

// Reinyección al arrancar y cada intervalo desde el fin del ciclo anterior (R7 de #3).
let recoveryStopped = false;
let stopRecoverySleep: (() => void) | undefined;
const recoveryTimer = {
  sleep: (ms: number): Promise<void> =>
    new Promise<void>((resolve) => {
      const timer = setTimeout(() => {
        stopRecoverySleep = undefined;
        resolve();
      }, ms);
      stopRecoverySleep = () => {
        clearTimeout(timer);
        stopRecoverySleep = undefined;
        resolve();
      };
    }),
};
const recoveryDone = runRecoveryLoop({
  store: receiptStore,
  spool: spoolStore,
  log: ingestionLog,
  intervalMs: config.ingestion.recoveryIntervalMs,
  timer: recoveryTimer,
  shouldStop: () => recoveryStopped,
});

const server = serve(
  {
    fetch: createApp({
      checkHealth,
      ingestion: {
        secret: config.ingestion.webhookSecret,
        maxBodyBytes: 1_048_576,
        ports: {
          store: receiptStore,
          spool: spoolStore,
          log: ingestionLog,
          dbTimeoutMs: config.ingestion.dbTimeoutMs,
        },
      },
    }).fetch,
    port: config.port,
  },
  (info) => {
    process.stdout.write(`API escuchando en el puerto ${info.port}\n`);
  },
);

const shutdown = (): void => {
  recoveryStopped = true;
  stopRecoverySleep?.();
  server.close(() => {
    // Se espera el ciclo activo; el pool de ingesta se cierra con el resto.
    void recoveryDone
      .catch(() => {})
      .finally(() => {
        void ingestionPool
          .end()
          .catch(() => {})
          .finally(() => {
            void probe.close().finally(() => process.exit(0));
          });
      });
  });
};
process.once('SIGINT', shutdown);
process.once('SIGTERM', shutdown);
