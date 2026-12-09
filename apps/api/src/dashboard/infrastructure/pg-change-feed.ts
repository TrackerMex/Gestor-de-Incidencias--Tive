import { Client } from 'pg';
import type { ChangeFeed, ChangeListener } from '@/dashboard/domain/dashboard-ports.ts';

export const DASHBOARD_CHANNEL = 'dashboard_invalidate';

/** Feed nunca disponible: lo usan los tests sin Postgres/LISTEN y el arranque sin canal. */
export function createAlwaysUnavailableFeed(): ChangeFeed {
  return {
    available: false,
    subscribe: () => () => {},
    close: () => Promise.resolve(),
  };
}

/**
 * Escucha compartida por proceso sobre `LISTEN dashboard_invalidate` (R9).
 * Abre la escucha antes de declararse disponible; ante pérdida cierra los
 * streams (vía `onClose`) y reintenta hasta recuperar.
 */
export class PgChangeFeed implements ChangeFeed {
  private readonly connectionString: string;
  private readonly listeners = new Set<ChangeListener>();
  private client: Client | null = null;
  private closed = false;
  private availableFlag = false;
  private retryTimer: ReturnType<typeof setTimeout> | undefined;

  constructor(connectionString: string) {
    this.connectionString = connectionString;
  }

  get available(): boolean {
    return this.availableFlag;
  }

  /** Conecta y escucha en segundo plano; nunca lanza. */
  start(): void {
    void this.connect();
  }

  subscribe(listener: ChangeListener): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  async close(): Promise<void> {
    this.closed = true;
    if (this.retryTimer !== undefined) clearTimeout(this.retryTimer);
    this.listeners.clear();
    if (this.client !== null) {
      const client = this.client;
      this.client = null;
      this.availableFlag = false;
      await client.end().catch(() => {});
    }
  }

  private async connect(): Promise<void> {
    if (this.closed) return;
    const client = new Client({ connectionString: this.connectionString });
    try {
      await client.connect();
      await client.query(`LISTEN "${DASHBOARD_CHANNEL}"`);
    } catch {
      await client.end().catch(() => {});
      this.scheduleRetry();
      return;
    }
    this.client = client;
    this.availableFlag = true;
    client.on('notification', (message) => {
      if (message.channel === DASHBOARD_CHANNEL) {
        for (const listener of [...this.listeners]) listener.onInvalidate();
      }
    });
    const onLost = (): void => {
      if (this.client !== client) return;
      this.client = null;
      this.availableFlag = false;
      for (const listener of [...this.listeners]) listener.onClose();
      this.scheduleRetry();
    };
    client.on('error', onLost);
    client.on('end', onLost);
  }

  private scheduleRetry(): void {
    if (this.closed) return;
    if (this.retryTimer !== undefined) return;
    this.retryTimer = setTimeout(() => {
      this.retryTimer = undefined;
      void this.connect();
    }, 5000);
  }
}
