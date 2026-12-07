// Raíz de composición: único punto que conoce todas las capas.
import { serve } from '@hono/node-server';
import { createApp } from './app.ts';
import { ConfigError, loadConfig, type Config } from './config/config.ts';
import { CheckHealth } from './health/application/check-health.use-case.ts';
import { PostgresDatabaseHealthProbe } from './health/infrastructure/postgres-database-health-probe.ts';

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

const server = serve({ fetch: createApp({ checkHealth }).fetch, port: config.port }, (info) => {
  process.stdout.write(`API escuchando en el puerto ${info.port}\n`);
});

const shutdown = (): void => {
  server.close(() => {
    void probe.close().finally(() => process.exit(0));
  });
};
process.once('SIGINT', shutdown);
process.once('SIGTERM', shutdown);
