/** Variables de entorno que lee la API (todas deben estar en .env.example). */
export const CONFIG_ENV_VARS = ['DATABASE_URL', 'PORT', 'HEALTH_DB_TIMEOUT_MS'] as const;

export interface Config {
  readonly databaseUrl: string;
  readonly port: number;
  readonly healthDbTimeoutMs: number;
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

/** Lee y valida la configuración desde variables de entorno (R9). */
export function loadConfig(env: Env): Config {
  const databaseUrl = env.DATABASE_URL?.trim() ?? '';
  if (databaseUrl === '') {
    throw new ConfigError('DATABASE_URL es obligatoria y no está definida');
  }
  return {
    databaseUrl,
    port: integerInRange('PORT', env.PORT, 3000, 1, 65_535),
    healthDbTimeoutMs: integerInRange('HEALTH_DB_TIMEOUT_MS', env.HEALTH_DB_TIMEOUT_MS, 2000, 1, 600_000),
  };
}
