import type { Client } from 'pg';
import type { ReconciliationLock } from '../domain/reconciliation-ports.ts';

/** Clave fija del advisory lock de conciliación (una sola ronda por proceso y réplica lógica). */
export const RECONCILIATION_ADVISORY_LOCK_KEY = 20260707;

/** `ReconciliationLock` sobre una conexión dedicada (`pg_try_advisory_lock`, R1). */
export class PostgresReconciliationLock implements ReconciliationLock {
  private readonly client: Client;

  constructor(client: Client) {
    this.client = client;
  }

  async tryAcquire(): Promise<boolean> {
    const { rows } = await this.client.query('SELECT pg_try_advisory_lock($1) AS held', [
      RECONCILIATION_ADVISORY_LOCK_KEY,
    ]);
    const held = (rows[0] as Record<string, unknown> | undefined)?.['held'];
    return held === true;
  }

  async release(): Promise<void> {
    await this.client.query('SELECT pg_advisory_unlock($1)', [RECONCILIATION_ADVISORY_LOCK_KEY]);
  }
}
