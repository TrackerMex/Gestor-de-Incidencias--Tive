import { withAbort, type TiveClock } from './tive-transport.ts';

/**
 * Límite preventivo de 100 peticiones por ventana de 60 s por clave
 * `método + plantilla de ruta + cuenta` (R7). Reloj inyectado para tests.
 */
export class TiveRateLimiter {
  private readonly hits = new Map<string, number[]>();
  private readonly clock: TiveClock;
  private readonly maxPerWindow: number;
  private readonly windowMs: number;

  constructor(clock: TiveClock, maxPerWindow = 100, windowMs = 60_000) {
    this.clock = clock;
    this.maxPerWindow = maxPerWindow;
    this.windowMs = windowMs;
  }

  async waitForSlot(key: string, signal?: AbortSignal): Promise<void> {
    for (;;) {
      signal?.throwIfAborted();
      const now = this.clock.now();
      const recent = (this.hits.get(key) ?? []).filter((t) => t > now - this.windowMs);
      if (recent.length < this.maxPerWindow) {
        recent.push(now);
        this.hits.set(key, recent);
        return;
      }
      const oldest = Math.min(...recent);
      await withAbort(signal, () => this.clock.sleep(Math.max(oldest + this.windowMs - now, 0), signal));
    }
  }
}
