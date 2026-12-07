/** Transporte HTTP inyectable: nunca se llama a la API real en tests (R2–R8). */
export type FetchFn = (
  url: string,
  init: {
    readonly method: string;
    readonly headers: Record<string, string>;
    readonly body?: string | FormData | undefined;
    readonly signal?: AbortSignal | undefined;
  },
) => Promise<Response>;

export interface TiveClock {
  now(): number;
  sleep(ms: number): Promise<void>;
}

export const systemClock: TiveClock = {
  now: () => Date.now(),
  sleep: (ms: number) => new Promise((resolve) => setTimeout(resolve, ms)),
};

/** `fetch` nativo de Node 26 (sin dependencias HTTP externas). */
export const defaultFetch: FetchFn = (url, init) => globalThis.fetch(url, init);
