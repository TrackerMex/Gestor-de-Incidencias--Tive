/** Variables de entorno que lee la API (todas deben estar en .env.example). */
export const CONFIG_ENV_VARS = [
  'DATABASE_URL',
  'PORT',
  'HEALTH_DB_TIMEOUT_MS',
  'TIVE_WEBHOOK_SECRET',
  'INGESTION_SPOOL_DIR',
  'INGESTION_DB_TIMEOUT_MS',
  'INGESTION_RECOVERY_INTERVAL_MS',
  'TIVE_CLIENT_ID',
  'TIVE_CLIENT_SECRET',
  'TIVE_ACCOUNT_ID',
  'TIVE_READ_ONLY',
  'TIVE_API_BASE_URL',
  'TIVE_API_TIMEOUT_MS',
  'TIVE_LIVE_LOOKUP_TIMEOUT_MS',
  'TIVE_TOKEN_REFRESH_MARGIN_S',
  'WORKER_ENABLED',
  'WORKER_POLL_INTERVAL_MS',
  'WORKER_BATCH_SIZE',
  'WORKER_MAX_ATTEMPTS',
  'AUTH_SESSION_SECRET',
  'AUTH_SESSION_TTL_HOURS',
  'ADMIN_EMAIL',
  'ADMIN_PASSWORD',
  'RECONCILIATION_ENABLED',
  'RECONCILIATION_INTERVAL_MS',
  'RECONCILIATION_OVERLAP_MINUTES',
  'RECONCILIATION_INITIAL_LOOKBACK_HOURS',
  'RECONCILIATION_MAX_SHIPMENT_FAILURES',
  'RECONCILIATION_PARKED_RETRY_MINUTES',
  'GAP_WEBHOOK_SILENCE_MS',
  'GAP_EVALUATION_INTERVAL_MS',
  'GAP_DEVICE_GRACE_MS',
  'GAP_CONTEXT_MAX_AGE_MS',
  'GAP_TRIGGER_COOLDOWN_MS',
  'EXPORT_MAX_ROWS',
  'ANALYTICS_REPEAT_THRESHOLD',
] as const;

export interface IngestionConfig {
  /** Secreto del webhook; ausente deshabilita la ingesta (R3 de #3). */
  readonly webhookSecret: string | undefined;
  /**
   * Directorio privado fuera del repo para el respaldo en disco (R6 de #3).
   * Obligatorio con la ingesta habilitada (decisión 7: volumen persistente);
   * ausente con la ingesta deshabilitada, donde no se exige.
   */
  readonly spoolDir: string | undefined;
  /** Plazo único de escritura primaria en ms (R6 de #3). */
  readonly dbTimeoutMs: number;
  /** Intervalo entre ciclos de recuperación en ms (R7 de #3). */
  readonly recoveryIntervalMs: number;
}

export interface WorkerConfig {
  /** Maestro del bucle del worker; `false` lo deja apagado (R11 de #6). */
  readonly enabled: boolean;
  /** Milisegundos entre el fin de un ciclo y el inicio del siguiente. */
  readonly pollIntervalMs: number;
  /** Filas máximas por ciclo, en orden FIFO (R1 de #6). */
  readonly batchSize: number;
  /** Reintentos de un fallo transitorio antes de aparcar en `error` (R8 de #6). */
  readonly maxAttempts: number;
}

export interface Config {
  readonly databaseUrl: string;
  readonly port: number;
  readonly healthDbTimeoutMs: number;
  readonly ingestion: IngestionConfig;
  readonly worker: WorkerConfig;
}

/** Configuración inválida. El mensaje nombra la variable, nunca su valor. */
export class ConfigError extends Error {
  override name = 'ConfigError';
}

type Env = Readonly<Record<string, string | undefined>>;

function integerInRange(name: string, raw: string | undefined, fallback: number, min: number, max: number): number {
  if (raw === undefined || raw.trim() === '') return fallback;
  const value = Number(raw);
  if (!Number.isInteger(value) || value < min || value > max) {
    throw new ConfigError(`${name} debe ser un entero entre ${min} y ${max}`);
  }
  return value;
}

function booleanFlag(name: string, raw: string | undefined, fallback: boolean): boolean {
  if (raw === undefined || raw.trim() === '') return fallback;
  const value = raw.trim().toLowerCase();
  if (value === 'true' || value === '1') return true;
  if (value === 'false' || value === '0') return false;
  throw new ConfigError(`${name} debe ser true o false`);
}

/** Lee y valida la configuración desde variables de entorno (R9). */
export function loadConfig(env: Env): Config {
  const databaseUrl = env.DATABASE_URL?.trim() ?? '';
  if (databaseUrl === '') {
    throw new ConfigError('DATABASE_URL es obligatoria y no está definida');
  }
  const webhookSecret = env.TIVE_WEBHOOK_SECRET?.trim() || undefined;
  const spoolDir = env.INGESTION_SPOOL_DIR?.trim() || undefined;
  if (webhookSecret !== undefined && spoolDir === undefined) {
    throw new ConfigError(
      'INGESTION_SPOOL_DIR es obligatoria con la ingesta habilitada y debe apuntar a un volumen persistente y privado',
    );
  }
  return {
    databaseUrl,
    port: integerInRange('PORT', env.PORT, 3000, 1, 65_535),
    healthDbTimeoutMs: integerInRange('HEALTH_DB_TIMEOUT_MS', env.HEALTH_DB_TIMEOUT_MS, 2000, 1, 600_000),
    ingestion: {
      webhookSecret,
      spoolDir,
      dbTimeoutMs: integerInRange('INGESTION_DB_TIMEOUT_MS', env.INGESTION_DB_TIMEOUT_MS, 2000, 1, 600_000),
      recoveryIntervalMs: integerInRange(
        'INGESTION_RECOVERY_INTERVAL_MS',
        env.INGESTION_RECOVERY_INTERVAL_MS,
        5000,
        1,
        3_600_000,
      ),
    },
    worker: {
      enabled: booleanFlag('WORKER_ENABLED', env.WORKER_ENABLED, true),
      pollIntervalMs: integerInRange('WORKER_POLL_INTERVAL_MS', env.WORKER_POLL_INTERVAL_MS, 5000, 1, 3_600_000),
      batchSize: integerInRange('WORKER_BATCH_SIZE', env.WORKER_BATCH_SIZE, 100, 1, 10_000),
      maxAttempts: integerInRange('WORKER_MAX_ATTEMPTS', env.WORKER_MAX_ATTEMPTS, 5, 1, 100),
    },
  };
}

export interface TiveClientConfig {
  readonly clientId: string;
  readonly clientSecret: string;
  /** Cuenta de Tive (`x-tive-account-id`), entero positivo int32. */
  readonly accountId: number;
  readonly baseUrl: string;
  readonly readOnly?: boolean;
  readonly timeoutMs: number;
  /** Segundos antes del vencimiento en que se renueva el token. */
  readonly tokenRefreshMarginS: number;
}

function requiredSecret(name: string, raw: string | undefined): string {
  const value = raw?.trim() ?? '';
  if (value === '') {
    throw new ConfigError(`${name} es obligatoria y no está definida`);
  }
  return value;
}

export interface AuthConfig {
  /** Secreto HMAC de la cookie de sesión; ausente deshabilita /api/auth/* con 503 (R8 de #9). */
  readonly sessionSecret: string | undefined;
  /** TTL de la sesión en horas (por defecto 12). */
  readonly sessionTtlHours: number;
}

/** Lee la configuración de sesión sin tocar `loadConfig` (R8 de #9). */
export function loadAuthConfig(env: Env): AuthConfig {
  const raw = env.AUTH_SESSION_SECRET?.trim() || undefined;
  if (raw !== undefined && raw.length < 32) {
    throw new ConfigError('AUTH_SESSION_SECRET debe tener al menos 32 caracteres');
  }
  return {
    sessionSecret: raw,
    sessionTtlHours: integerInRange('AUTH_SESSION_TTL_HOURS', env.AUTH_SESSION_TTL_HOURS, 12, 1, 720),
  };
}

export interface SeedAdminConfig {
  readonly adminEmail: string;
  readonly adminPassword: string;
}

/** Lee las credenciales del admin inicial (R12 de #9). No toca `loadConfig`. */
export function loadSeedAdminConfig(env: Env): SeedAdminConfig {
  const adminEmail = env.ADMIN_EMAIL?.trim() ?? '';
  if (adminEmail === '') {
    throw new ConfigError('ADMIN_EMAIL es obligatoria y no está definida');
  }
  const adminPassword = env.ADMIN_PASSWORD ?? '';
  if (adminPassword.length < 8) {
    throw new ConfigError('ADMIN_PASSWORD es obligatoria y debe tener al menos 8 caracteres');
  }
  return { adminEmail, adminPassword };
}

export function loadTiveReadOnly(env: Env): boolean {
  return booleanFlag('TIVE_READ_ONLY', env.TIVE_READ_ONLY, false);
}

/** Lee y valida la configuración del cliente de Tive (R1 de #5). No toca `loadConfig`. */
export function loadTiveConfig(env: Env): TiveClientConfig {
  const clientId = requiredSecret('TIVE_CLIENT_ID', env.TIVE_CLIENT_ID);
  const clientSecret = requiredSecret('TIVE_CLIENT_SECRET', env.TIVE_CLIENT_SECRET);
  const accountRaw = env.TIVE_ACCOUNT_ID?.trim() ?? '';
  const accountId = accountRaw === '' ? NaN : Number(accountRaw);
  if (!Number.isInteger(accountId) || accountId < 1 || accountId > 2_147_483_647) {
    throw new ConfigError('TIVE_ACCOUNT_ID es obligatoria y debe ser un entero positivo (int32)');
  }
  const baseUrl = (env.TIVE_API_BASE_URL?.trim() || 'https://api.tive.com/public/v3').replace(/\/+$/, '');
  try {
    const parsed = new URL(baseUrl);
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') throw new Error('protocolo');
  } catch {
    throw new ConfigError('TIVE_API_BASE_URL debe ser una URL http(s) válida');
  }
  return {
    clientId,
    clientSecret,
    accountId,
    baseUrl,
    readOnly: loadTiveReadOnly(env),
    timeoutMs: integerInRange('TIVE_API_TIMEOUT_MS', env.TIVE_API_TIMEOUT_MS, 10000, 1, 600_000),
    tokenRefreshMarginS: integerInRange('TIVE_TOKEN_REFRESH_MARGIN_S', env.TIVE_TOKEN_REFRESH_MARGIN_S, 60, 0, 3600),
  };
}

/** Presupuesto total de una consulta interactiva (#18), distinto del timeout por intento. */
export function loadTiveLiveTimeout(env: Env): number {
  return integerInRange('TIVE_LIVE_LOOKUP_TIMEOUT_MS', env.TIVE_LIVE_LOOKUP_TIMEOUT_MS, 8000, 1, 600_000);
}

export interface ReconciliationConfig {
  /** Maestro del bucle automático; en `false` no arranca (por defecto `true`). */
  readonly enabled: boolean;
  /** Milisegundos entre el fin de un ciclo y el inicio del siguiente (por defecto `900000` = 15 min). */
  readonly intervalMs: number;
  /** Solape en minutos restado al checkpoint de cada envío (por defecto `30`). */
  readonly overlapMinutes: number;
  /** Ventana inicial en horas sin checkpoint propio (por defecto `24`). */
  readonly initialLookbackHours: number;
  /** Fallos consecutivos antes de apartar un envío (por defecto `5`). */
  readonly maxShipmentFailures: number;
  /** Minutos antes de reintentar solo un envío apartado (por defecto `60`). */
  readonly parkedRetryMinutes: number;
}

/** Lee la configuración de conciliación (R6 de #7). No toca `loadConfig`. */
export function loadReconciliationConfig(env: Env): ReconciliationConfig {
  return {
    enabled: booleanFlag('RECONCILIATION_ENABLED', env.RECONCILIATION_ENABLED, true),
    intervalMs: integerInRange('RECONCILIATION_INTERVAL_MS', env.RECONCILIATION_INTERVAL_MS, 900_000, 1, 3_600_000),
    overlapMinutes: integerInRange('RECONCILIATION_OVERLAP_MINUTES', env.RECONCILIATION_OVERLAP_MINUTES, 30, 1, 10_080),
    initialLookbackHours: integerInRange(
      'RECONCILIATION_INITIAL_LOOKBACK_HOURS',
      env.RECONCILIATION_INITIAL_LOOKBACK_HOURS,
      24,
      1,
      720,
    ),
    maxShipmentFailures: integerInRange(
      'RECONCILIATION_MAX_SHIPMENT_FAILURES',
      env.RECONCILIATION_MAX_SHIPMENT_FAILURES,
      5,
      1,
      100,
    ),
    parkedRetryMinutes: integerInRange(
      'RECONCILIATION_PARKED_RETRY_MINUTES',
      env.RECONCILIATION_PARKED_RETRY_MINUTES,
      60,
      1,
      10_080,
    ),
  };
}

export interface GapDetectionConfig {
  /** Umbral de silencio global en ms (por defecto `900000` = 15 min). */
  readonly webhookSilenceMs: number;
  /** Espera entre el fin de una evaluación y la siguiente (por defecto `30000`). */
  readonly evaluationIntervalMs: number;
  /** Margen adicional al intervalo de transmisión por dispositivo (por defecto `300000`; admite cero). */
  readonly deviceGraceMs: number;
  /** Antigüedad máxima de la instantánea de envíos (por defecto `900000` = 15 min). */
  readonly contextMaxAgeMs: number;
  /** Separación mínima entre admisiones tempranas aceptadas (por defecto `120000` = 2 min). */
  readonly triggerCooldownMs: number;
}

/** Lee los umbrales de detección de huecos (R1 de #8). No toca `loadConfig`. */
export function loadGapConfig(env: Env): GapDetectionConfig {
  const maxInt32 = 2_147_483_647;
  return {
    webhookSilenceMs: integerInRange('GAP_WEBHOOK_SILENCE_MS', env.GAP_WEBHOOK_SILENCE_MS, 900_000, 1, maxInt32),
    evaluationIntervalMs: integerInRange(
      'GAP_EVALUATION_INTERVAL_MS',
      env.GAP_EVALUATION_INTERVAL_MS,
      30_000,
      1,
      maxInt32,
    ),
    deviceGraceMs: integerInRange('GAP_DEVICE_GRACE_MS', env.GAP_DEVICE_GRACE_MS, 300_000, 0, maxInt32),
    contextMaxAgeMs: integerInRange('GAP_CONTEXT_MAX_AGE_MS', env.GAP_CONTEXT_MAX_AGE_MS, 900_000, 1, maxInt32),
    triggerCooldownMs: integerInRange('GAP_TRIGGER_COOLDOWN_MS', env.GAP_TRIGGER_COOLDOWN_MS, 120_000, 1, maxInt32),
  };
}

export interface DashboardExportConfig {
  /** Filas máximas del `.xlsx` (por defecto `5000`; se exportan las más recientes). */
  readonly maxRows: number;
}

/** Lee el tope de exportación a Excel (R5 de #14). No toca `loadConfig`. */
export function loadDashboardExportConfig(env: Env): DashboardExportConfig {
  return {
    maxRows: integerInRange('EXPORT_MAX_ROWS', env.EXPORT_MAX_ROWS, 5000, 1, 1_000_000),
  };
}

export interface AnalyticsConfig {
  /** Incidencias del mismo tipo en el periodo para marcar un dispositivo como reincidente (por defecto `3`). */
  readonly repeatThreshold: number;
}

/** Lee el umbral de reincidentes (R5 de #15). No toca `loadConfig`. */
export function loadAnalyticsConfig(env: Env): AnalyticsConfig {
  return {
    repeatThreshold: integerInRange('ANALYTICS_REPEAT_THRESHOLD', env.ANALYTICS_REPEAT_THRESHOLD, 3, 2, 1_000_000),
  };
}
