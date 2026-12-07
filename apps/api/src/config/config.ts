/** Variables de entorno que lee la API (todas deben estar en .env.example). */
export const CONFIG_ENV_VARS = [
  'DATABASE_URL',
  'PORT',
  'HEALTH_DB_TIMEOUT_MS',
  'TIVE_WEBHOOK_SECRET',
  'INGESTION_SPOOL_DIR',
  'INGESTION_DB_TIMEOUT_MS',
  'INGESTION_RECOVERY_INTERVAL_MS',
] as const;

export interface IngestionConfig {
  /** Secreto del webhook; ausente deshabilita la ingesta (R3 de #3). */
  readonly webhookSecret: string | undefined;
  /** Directorio privado fuera del repo para el respaldo en disco (R6 de #3). */
  readonly spoolDir: string;
  /** Plazo único de escritura primaria en ms (R6 de #3). */
  readonly dbTimeoutMs: number;
  /** Intervalo entre ciclos de recuperación en ms (R7 de #3). */
  readonly recoveryIntervalMs: number;
}

export interface Config {
  readonly databaseUrl: string;
  readonly port: number;
  readonly healthDbTimeoutMs: number;
  readonly ingestion: IngestionConfig;
}

/** Configuración inválida. El mensaje nombra la variable, nunca su valor. */
export class ConfigError extends Error {
  override name = 'ConfigError';
}

import { tmpdir } from 'node:os';
import path from 'node:path';

type Env = Readonly<Record<string, string | undefined>>;

function integerInRange(name: string, raw: string | undefined, fallback: number, min: number, max: number): number {
  if (raw === undefined || raw.trim() === '') return fallback;
  const value = Number(raw);
  if (!Number.isInteger(value) || value < min || value > max) {
    throw new ConfigError(`${name} debe ser un entero entre ${min} y ${max}`);
  }
  return value;
}

/** Lee y valida la configuración desde variables de entorno (R9). */
export function loadConfig(env: Env): Config {
  const databaseUrl = env.DATABASE_URL?.trim() ?? '';
  if (databaseUrl === '') {
    throw new ConfigError('DATABASE_URL es obligatoria y no está definida');
  }
  const webhookSecret = env.TIVE_WEBHOOK_SECRET?.trim() || undefined;
  // Respaldo por defecto: la spec solo exige DATABASE_URL como obligatoria y la
  // sección de ingesta es opcional, así que hay un valor de desarrollo. No es
  // persistente entre reinicios: en producción INGESTION_SPOOL_DIR debe apuntar
  // a un volumen persistente (ver .env.example). El adaptador crea y mantiene
  // el directorio efectivo con 0700 sin depender del umask.
  const spoolDir = env.INGESTION_SPOOL_DIR?.trim() || path.join(tmpdir(), 'tive-ingestion-spool');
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
  };
}
