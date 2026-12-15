// Raíz de composición: único punto que conoce todas las capas.
import { Pool, Client } from 'pg';
import { drizzle } from 'drizzle-orm/node-postgres';
import * as dbSchema from './db/schema.ts';
import { serve } from '@hono/node-server';
import { createApp } from './app.ts';
import { DrizzleAuditLogReader } from './auth/infrastructure/drizzle-audit-log-reader.ts';
import { DrizzleTiveLiveReader } from './incidents/infrastructure/drizzle-tive-live-reader.ts';
import { GetTiveLive } from './incidents/application/get-tive-live.use-case.ts';
import { loadTiveLiveTimeout } from './config/config.ts';
import {
  ConfigError,
  loadAuthConfig,
  loadConfig,
  loadTiveConfig,
  loadTiveReadOnly,
  type Config,
  type TiveClientConfig,
} from './config/config.ts';
import { CheckHealth } from './health/application/check-health.use-case.ts';
import { PostgresDatabaseHealthProbe } from './health/infrastructure/postgres-database-health-probe.ts';
import { createDbClient } from './db/client.ts';
import type { SpoolStore } from './ingestion/domain/spool-store.ts';
import { SpoolUnavailableError } from './ingestion/domain/spool-store.ts';
import { DrizzleReceiptStore } from './ingestion/infrastructure/drizzle-receipt-store.ts';
import { FileSpoolStore } from './ingestion/infrastructure/file-spool.ts';
import { createStdoutIngestionLogger } from './ingestion/infrastructure/ingestion-logger.ts';
import { runRecoveryLoop } from './ingestion/infrastructure/recovery-loop.ts';
import { DrizzleEventQueue } from './processing/infrastructure/drizzle-event-queue.ts';
import { DrizzleReadingStore } from './processing/infrastructure/drizzle-reading-store.ts';
import { DrizzleAlertStore } from './processing/infrastructure/drizzle-alert-store.ts';
import { DrizzleIncidentRecords } from './incidents/infrastructure/drizzle-incident-records.ts';
import { createIncidentLifecycle } from './incidents/application/manage-incident.use-case.ts';
import { runWorkerLoop } from './processing/infrastructure/worker-loop.ts';
import { DrizzleAuditLogger } from './auth/infrastructure/drizzle-audit-logger.ts';
import { DrizzleUserRepository } from './auth/infrastructure/drizzle-user-repository.ts';
import { HmacSessionService } from './auth/infrastructure/hmac-session-service.ts';
import { ScryptPasswordHasher } from './auth/infrastructure/scrypt-password-hasher.ts';
import { DrizzleOperatorStore } from './incidents/infrastructure/drizzle-operator-store.ts';
import { DispatchOutboxJob, type DispatchResult } from './incidents/application/dispatch-outbox.use-case.ts';
import { runOutboxLoop } from './incidents/infrastructure/outbox-consumer.ts';
import { HttpTiveApiClient } from './tive-api/infrastructure/http-tive-api-client.ts';
import { createAuditReader } from './tive-api/infrastructure/audit-reader.ts';
import { loadReconciliationConfig } from './config/config.ts';
import { RunReconciliationRound } from './reconciliation/application/run-reconciliation-round.use-case.ts';
import { DrizzleCheckpointStore } from './reconciliation/infrastructure/drizzle-checkpoint-store.ts';
import { DrizzleActiveShipmentContextStore } from './reconciliation/infrastructure/drizzle-active-shipment-context-store.ts';
import { PostgresReconciliationLock } from './reconciliation/infrastructure/postgres-reconciliation-lock.ts';
import { ReconciliationTriggerService } from './reconciliation/infrastructure/reconciliation-trigger.ts';
import { loadGapConfig } from './config/config.ts';
import { loadAnalyticsConfig, loadDashboardExportConfig } from './config/config.ts';
import { DrizzleAnalyticsRepository } from './analytics/infrastructure/drizzle-analytics-repository.ts';
import { ExcelExportWorkbook } from './incidents/infrastructure/excel-export-workbook.ts';
import { GapDetector } from './gap-detection/application/gap-detector.ts';
import { GetWebhookStatus } from './gap-detection/application/get-webhook-status.use-case.ts';
import { DrizzleWebhookReceptionStore } from './gap-detection/infrastructure/drizzle-webhook-reception-store.ts';
import { DrizzleReadingProbe } from './gap-detection/infrastructure/drizzle-reading-probe.ts';
import { InMemoryGapMetrics, createStdoutGapLogger } from './gap-detection/infrastructure/in-memory-gap-metrics.ts';
import { runGapLoop } from './gap-detection/infrastructure/gap-detector-loop.ts';
import { runReconciliationLoop } from './reconciliation/infrastructure/reconciliation-loop.ts';
import { DrizzleAlertCatalogRepository } from './alert-catalog/infrastructure/drizzle-alert-catalog-repository.ts';
import { ResolveAlertCatalogEntry } from './alert-catalog/application/resolve-alert-catalog.use-case.ts';
import { RawCustomFieldSeverityReader } from './alert-catalog/infrastructure/raw-custom-field-severity-reader.ts';
import { DrizzleDashboardRepository } from './dashboard/infrastructure/drizzle-dashboard-repository.ts';
import { PgChangeFeed } from './dashboard/infrastructure/pg-change-feed.ts';

let config: Config;
let tiveReadOnly: boolean;
try {
  config = loadConfig(process.env);
  tiveReadOnly = loadTiveReadOnly(process.env);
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
// Sin directorio no hay dónde respaldar ni qué recuperar: la ruta responde 503
// y el ciclo no arranca. Con ingesta habilitada el directorio siempre existe
// porque loadConfig lo exige.
const spoolStore: SpoolStore =
  config.ingestion.spoolDir === undefined
    ? {
        save: () => Promise.reject(new SpoolUnavailableError('ingesta deshabilitada')),
        list: () => Promise.resolve({ deliveries: [], corrupt: [] }),
        remove: () => Promise.resolve(),
      }
    : new FileSpoolStore(config.ingestion.spoolDir);

// Reinyección al arrancar y cada intervalo desde el fin del ciclo anterior (R7 de #3).
// Sin directorio no hay nada que recuperar y el ciclo ni siquiera arranca.
const recoveryActive = config.ingestion.spoolDir !== undefined;
let recoveryStopped = !recoveryActive;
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
const recoveryDone = recoveryActive
  ? runRecoveryLoop({
      store: receiptStore,
      spool: spoolStore,
      log: ingestionLog,
      intervalMs: config.ingestion.recoveryIntervalMs,
      timer: recoveryTimer,
      shouldStop: () => recoveryStopped,
    })
  : Promise.resolve();

// Worker de eventos (R11 de #6): reclama, normaliza y abre incidencias.
// Pool propio; solo arranca si WORKER_ENABLED es true (por defecto, siempre).
const workerPool = new Pool({ connectionString: config.databaseUrl, max: 5 });
const workerDb = createDbClient(workerPool);
const workerIncidents = createIncidentLifecycle(new DrizzleIncidentRecords(workerDb));
const workerActive = config.worker.enabled;
let workerStopped = !workerActive;
let stopWorkerSleep: (() => void) | undefined;
const workerTimer = {
  sleep: (ms: number): Promise<void> =>
    new Promise<void>((resolve) => {
      const timer = setTimeout(() => {
        stopWorkerSleep = undefined;
        resolve();
      }, ms);
      stopWorkerSleep = () => {
        clearTimeout(timer);
        stopWorkerSleep = undefined;
        resolve();
      };
    }),
};
const workerDone = workerActive
  ? runWorkerLoop({
      queue: new DrizzleEventQueue(workerDb),
      readings: new DrizzleReadingStore(workerDb),
      alerts: new DrizzleAlertStore(workerDb),
      incidents: workerIncidents,
      maxAttempts: config.worker.maxAttempts,
      batchSize: config.worker.batchSize,
      intervalMs: config.worker.pollIntervalMs,
      timer: workerTimer,
      shouldStop: () => workerStopped,
    })
  : Promise.resolve();

// Autenticación (R8 de #9): pool propio; sin AUTH_SESSION_SECRET las rutas
// de /api/auth responden 503 sin tumbar el tablero (app.ts monta el stub).
const authConfig = loadAuthConfig(process.env);
const authPool = new Pool({ connectionString: config.databaseUrl, max: 5 });
const authDb = createDbClient(authPool);
const authDeps =
  authConfig.sessionSecret === undefined
    ? undefined
    : {
        users: new DrizzleUserRepository(authDb),
        passwords: new ScryptPasswordHasher(),
        sessions: new HmacSessionService({
          secret: authConfig.sessionSecret,
          ttlSeconds: authConfig.sessionTtlHours * 3600,
        }),
        audit: new DrizzleAuditLogger(authDb),
        cookieSecure: process.env.NODE_ENV === 'production',
      };

// Pool propio del tablero (lecturas) y de las acciones humanas.
const dashboardPool = new Pool({ connectionString: config.databaseUrl, max: 5 });
const dashboardDb = createDbClient(dashboardPool);
const incidentsPool = new Pool({ connectionString: config.databaseUrl, max: 5 });
const incidentsDb = createDbClient(incidentsPool);

// Sincronización con Tive (R9–R11 de #10): una única instancia del cliente
// compartida por el consumidor. Sin configuración de Tive el consumidor no
// arranca, pero las rutas locales siguen disponibles (lecturas de #11 y
// acciones que confirman localmente sin red).
let tiveConfig: TiveClientConfig | undefined;
try {
  tiveConfig = loadTiveConfig(process.env);
} catch (error) {
  if (!(error instanceof ConfigError)) throw error;
  process.stderr.write(`Sincronización con Tive deshabilitada: ${(error as ConfigError).message}\n`);
}
const operatorStore = new DrizzleOperatorStore(incidentsDb, { tiveReadOnly });
const catalogRepository = new DrizzleAlertCatalogRepository(incidentsDb);
const catalogOverrides = new RawCustomFieldSeverityReader();
const dashboardReader = new DrizzleDashboardRepository(dashboardDb, {
  repository: new DrizzleAlertCatalogRepository(dashboardDb),
  overrides: new RawCustomFieldSeverityReader(),
});
const dashboardFeed = new PgChangeFeed(config.databaseUrl);
dashboardFeed.start();
const outboxActive = tiveConfig !== undefined && !tiveReadOnly;
// Instancia única del cliente de Tive (#5, R2 de #7): la comparten el
// consumidor de #10 y la conciliación, con su caché de token y su límite.
const tive = tiveConfig === undefined ? undefined : new HttpTiveApiClient({ config: tiveConfig });
const clientId = process.env.TIVE_CLIENT_ID?.trim();
const clientSecret = process.env.TIVE_CLIENT_SECRET?.trim();
const supervisionReader =
  clientId && clientSecret && clientId !== 'change-me' && clientSecret !== 'change-me'
    ? createAuditReader({ clientId, clientSecret })
    : undefined;
let liveTimeoutMs: number | undefined;
try {
  liveTimeoutMs = loadTiveLiveTimeout(process.env);
} catch (error) {
  if (!(error instanceof ConfigError)) throw error;
  process.stderr.write(`Consulta en vivo a Tive deshabilitada: ${error.message}\n`);
}
const tiveLiveLookup = new GetTiveLive({
  reader: new DrizzleTiveLiveReader(incidentsDb, tiveConfig?.accountId),
  tive: liveTimeoutMs === undefined ? undefined : tive,
  timeoutMs: liveTimeoutMs ?? 8000,
});

const outboxClient = outboxActive ? new Client({ connectionString: config.databaseUrl }) : null;
const outboxDb = outboxActive && outboxClient !== null ? drizzle(outboxClient, { schema: dbSchema }) : incidentsDb;
const outboxWorkerId = `incidents-${process.pid}`;
let outboxStopped = !outboxActive;
let stopOutboxSleep: (() => void) | undefined;
const outboxTimer = {
  sleep: (ms: number): Promise<void> =>
    new Promise<void>((resolve) => {
      const timer = setTimeout(() => {
        stopOutboxSleep = undefined;
        resolve();
      }, ms);
      stopOutboxSleep = () => {
        clearTimeout(timer);
        stopOutboxSleep = undefined;
        resolve();
      };
    }),
};
const outboxDone = outboxActive
  ? (async () => {
      await outboxClient?.connect().catch(() => {});
      if (outboxClient === null || tiveConfig === undefined || tive === undefined) return;
      const dispatch = (): Promise<DispatchResult> =>
        new DispatchOutboxJob({
          store: new DrizzleOperatorStore(outboxDb),
          tive,
          now: () => new Date(),
          workerId: outboxWorkerId,
          claimTtlMs: 300_000,
          maxAttempts: 5,
          backoffsMs: [30_000, 60_000, 120_000, 240_000],
        }).execute();
      await runOutboxLoop({
        dispatch,
        timer: outboxTimer,
        intervalMs: config.worker.pollIntervalMs,
        shouldStop: () => outboxStopped,
      }).finally(() => outboxClient.end().catch(() => {}));
    })()
  : Promise.resolve();

// Conciliación periódica (#7): pool propio; el candado usa una conexión
// dedicada. Sin Tive no hay disparos (POST responde 503) pero el estado
// sigue disponible; el bucle solo arranca habilitado y con Tive, sin ronda
// inmediata (la temprana la dispara #8 vía `ReconciliationTrigger`).
const reconConfig = loadReconciliationConfig(process.env);
const reconPool = new Pool({ connectionString: config.databaseUrl, max: 5 });
const reconDb = createDbClient(reconPool);
const reconCheckpoints = new DrizzleCheckpointStore(reconDb);
const reconContext = new DrizzleActiveShipmentContextStore(reconDb);
const reconLockClient = tive === undefined ? null : new Client({ connectionString: config.databaseUrl });
const reconTrigger =
  tive === undefined || tiveConfig === undefined || reconLockClient === null
    ? undefined
    : new ReconciliationTriggerService({
        enabled: reconConfig.enabled,
        tive,
        lock: new PostgresReconciliationLock(reconLockClient),
        rounds: {
          run: (input) =>
            new RunReconciliationRound({
              tive,
              checkpoints: reconCheckpoints,
              status: reconCheckpoints,
              context: reconContext,
              readings: new DrizzleReadingStore(reconDb),
              alerts: new DrizzleAlertStore(reconDb),
              lifecycle: createIncidentLifecycle(new DrizzleIncidentRecords(reconDb)),
              accountId: String(tiveConfig.accountId),
              overlapMinutes: reconConfig.overlapMinutes,
              initialLookbackHours: reconConfig.initialLookbackHours,
              maxShipmentFailures: reconConfig.maxShipmentFailures,
              parkedRetryMinutes: reconConfig.parkedRetryMinutes,
            }).execute(input),
        },
      });
const reconLoopActive = reconTrigger !== undefined && reconConfig.enabled;
let reconStopped = !reconLoopActive;
let stopReconSleep: (() => void) | undefined;
const reconTimer = {
  sleep: (ms: number): Promise<void> =>
    new Promise<void>((resolve) => {
      const timer = setTimeout(() => {
        stopReconSleep = undefined;
        resolve();
      }, ms);
      stopReconSleep = () => {
        clearTimeout(timer);
        stopReconSleep = undefined;
        resolve();
      };
    }),
};
const reconDone = reconLoopActive
  ? (async () => {
      await reconLockClient?.connect().catch(() => {});
      if (reconTrigger === undefined) return;
      await runReconciliationLoop({
        trigger: reconTrigger,
        timer: reconTimer,
        intervalMs: reconConfig.intervalMs,
        shouldStop: () => reconStopped,
      }).finally(() => reconLockClient?.end().catch(() => {}));
    })()
  : Promise.resolve();

// Detección de huecos (R12 de #8): pool propio; el detector usa la puerta
// compartida de #7, la instantánea persistida y lecturas locales (sin Tive).
const gapConfig = loadGapConfig(process.env);
const gapPool = new Pool({ connectionString: config.databaseUrl, max: 5 });
const gapDb = createDbClient(gapPool);
const gapMetrics = new InMemoryGapMetrics({ log: createStdoutGapLogger() });
const gapDetector = new GapDetector({
  trigger: reconTrigger,
  context: reconContext,
  reception: new DrizzleWebhookReceptionStore(gapDb),
  readings: new DrizzleReadingProbe(gapDb),
  config: {
    webhookSilenceMs: gapConfig.webhookSilenceMs,
    deviceGraceMs: gapConfig.deviceGraceMs,
    contextMaxAgeMs: gapConfig.contextMaxAgeMs,
    triggerCooldownMs: gapConfig.triggerCooldownMs,
  },
  clock: {
    wallNow: () => new Date(),
    monotonicNow: () => performance.now(),
  },
  metrics: gapMetrics,
});
const gapGetStatus = new GetWebhookStatus({ peekPublicStatus: () => gapDetector.peekPublicStatus() });
let gapStopped = false;
let stopGapSleep: (() => void) | undefined;
const gapTimer = {
  sleep: (ms: number): Promise<void> =>
    new Promise<void>((resolve) => {
      const timer = setTimeout(() => {
        stopGapSleep = undefined;
        resolve();
      }, ms);
      stopGapSleep = () => {
        clearTimeout(timer);
        stopGapSleep = undefined;
        resolve();
      };
    }),
};
const gapDone = runGapLoop({
  detector: gapDetector,
  timer: gapTimer,
  intervalMs: gapConfig.evaluationIntervalMs,
  shouldStop: () => gapStopped,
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
      auth: authDeps,
      supervision: supervisionReader,
      auditLog:
        authDeps === undefined
          ? undefined
          : {
              sessions: authDeps.sessions,
              users: authDeps.users,
              reader: new DrizzleAuditLogReader(authDb),
            },
      tiveLive:
        authDeps === undefined
          ? undefined
          : {
              sessions: authDeps.sessions,
              users: authDeps.users,
              lookup: tiveLiveLookup,
            },
      dashboard: {
        reader: dashboardReader,
        feed: dashboardFeed,
        sessions: authDeps?.sessions,
        users: authDeps?.users,
      },
      alertCatalog: {
        catalog: new DrizzleAlertCatalogRepository(dashboardDb),
        audit: new DrizzleAuditLogger(authDb),
        sessions: authDeps?.sessions,
        users: authDeps?.users,
      },
      operators:
        authDeps === undefined
          ? undefined
          : {
              store: operatorStore,
              operations: operatorStore,
              catalog: (alertType, raw) =>
                new ResolveAlertCatalogEntry(catalogRepository, catalogOverrides).execute({ alertType, raw }),
              sessions: authDeps.sessions,
              users: authDeps.users,
            },
      incidentExport:
        authDeps === undefined
          ? undefined
          : {
              reader: dashboardReader,
              workbook: new ExcelExportWorkbook(),
              audit: authDeps.audit,
              maxRows: loadDashboardExportConfig(process.env).maxRows,
              sessions: authDeps.sessions,
              users: authDeps.users,
            },
      reconciliation:
        authDeps === undefined
          ? undefined
          : {
              trigger: reconTrigger,
              status: reconCheckpoints,
              audit: authDeps.audit,
              sessions: authDeps.sessions,
              users: authDeps.users,
            },
      gap: {
        status: () => gapGetStatus.execute(),
        now: () => new Date(),
        silenceThresholdSeconds: Math.floor(gapConfig.webhookSilenceMs / 1000),
      },
      analytics: {
        repository: new DrizzleAnalyticsRepository(dashboardDb),
        repeatThreshold: loadAnalyticsConfig(process.env).repeatThreshold,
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
  workerStopped = true;
  stopWorkerSleep?.();
  outboxStopped = true;
  stopOutboxSleep?.();
  reconStopped = true;
  stopReconSleep?.();
  gapStopped = true;
  stopGapSleep?.();
  server.close(() => {
    // Se esperan los ciclos activos; los pools se cierran con el resto.
    void recoveryDone
      .catch(() => {})
      .finally(() => {
        void workerDone
          .catch(() => {})
          .finally(() => {
            void outboxDone
              .catch(() => {})
              .finally(() => {
                void reconDone
                  .catch(() => {})
                  .finally(() => {
                    void gapDone
                      .catch(() => {})
                      .finally(() => {
                        void ingestionPool
                          .end()
                          .catch(() => {})
                          .finally(() => {
                            void workerPool
                              .end()
                              .catch(() => {})
                              .finally(() => {
                                void dashboardFeed
                                  .close()
                                  .catch(() => {})
                                  .finally(() => {
                                    void dashboardPool
                                      .end()
                                      .catch(() => {})
                                      .finally(() => {
                                        void authPool
                                          .end()
                                          .catch(() => {})
                                          .finally(() => {
                                            void incidentsPool
                                              .end()
                                              .catch(() => {})
                                              .finally(() => {
                                                if (outboxClient !== null) {
                                                  void outboxClient.end().catch(() => {});
                                                }
                                                if (reconLockClient !== null) {
                                                  void reconLockClient.end().catch(() => {});
                                                }
                                                void reconPool.end().catch(() => {});
                                                void gapPool
                                                  .end()
                                                  .catch(() => {})
                                                  .finally(() => {
                                                    void probe.close().finally(() => process.exit(0));
                                                  });
                                              });
                                          });
                                      });
                                  });
                              });
                          });
                      });
                  });
              });
          });
      });
  });
};
process.once('SIGINT', shutdown);
process.once('SIGTERM', shutdown);
