/** Cada petición reemplaza la anterior y solo la vigente puede actualizar la vista. */
export class LatestRequest {
  private pending: AbortController | undefined;

  begin(): AbortSignal {
    this.cancel();
    this.pending = new AbortController();
    return this.pending.signal;
  }

  current(signal: AbortSignal): boolean {
    return !signal.aborted && signal === this.pending?.signal;
  }

  cancel(): void {
    this.pending?.abort();
    this.pending = undefined;
  }
}
