type Load<T> = (signal: AbortSignal) => Promise<T>;

/** Una sola lectura en curso. La última señal pendiente se atiende al terminar. */
export class RefreshQueue<T> {
  private active: AbortController | null = null;
  private pending: Load<T> | null = null;
  private readonly onValue: (value: T) => void;
  private readonly onError: () => void;

  constructor(onValue: (value: T) => void, onError: () => void) {
    this.onValue = onValue;
    this.onError = onError;
  }

  refresh(load: Load<T>): void {
    if (this.active !== null) {
      this.pending = load;
      return;
    }
    const active = new AbortController();
    this.active = active;
    void this.run(load, active);
  }

  private async run(load: Load<T>, active: AbortController): Promise<void> {
    try {
      const value = await load(active.signal);
      if (!active.signal.aborted) this.onValue(value);
    } catch {
      if (!active.signal.aborted) this.onError();
    } finally {
      if (this.active === active) {
        this.active = null;
        const next = this.pending;
        this.pending = null;
        if (next !== null) this.refresh(next);
      }
    }
  }

  dispose(): void {
    this.pending = null;
    this.active?.abort();
    this.active = null;
  }
}
