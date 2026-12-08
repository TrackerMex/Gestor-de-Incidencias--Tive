/** Una sola suscripción SSE por instancia de la SPA (R10). Relee por ready e invalidate. */

export type StreamStatus = 'conectado' | 'reconectando';
export type StreamSignal = 'ready' | 'reconnect' | 'invalidate';

export class DashboardStream {
  private source: EventSource | null = null;
  private readonly onSignal: (signal: StreamSignal) => void;
  private readonly onStatus: (status: StreamStatus) => void;
  private reconnects = 0;
  private seenReady = false;

  constructor(onSignal: (signal: StreamSignal) => void, onStatus: (status: StreamStatus) => void) {
    this.onSignal = onSignal;
    this.onStatus = onStatus;
  }

  connect(): void {
    this.disconnect();
    const source = new EventSource('/api/dashboard/events');
    this.source = source;
    source.addEventListener('ready', () => {
      this.onStatus('conectado');
      // El `ready` tras una reconexión delimita el intervalo no visto (R3 de #13).
      this.onSignal(this.seenReady ? 'reconnect' : 'ready');
      this.seenReady = true;
    });
    source.addEventListener('invalidate', () => {
      this.onSignal('invalidate');
    });
    source.onerror = (): void => {
      this.reconnects += 1;
      this.onStatus('reconectando');
      // EventSource reintenta solo; al reconectar llegará `ready` con snapshot.
    };
    source.onopen = (): void => {
      if (this.reconnects > 0) this.onStatus('conectado');
    };
  }

  disconnect(): void {
    this.source?.close();
    this.source = null;
  }
}
