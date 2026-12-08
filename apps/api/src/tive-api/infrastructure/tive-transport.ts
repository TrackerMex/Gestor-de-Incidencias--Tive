import { setTimeout as sleepTimer } from 'node:timers/promises';

/** Transporte HTTP inyectable: nunca se llama a la API real en tests (R2–R8). */
export type FetchFn = (
  url: string,
  init: {
    readonly method: string;
    readonly headers: Record<string, string>;
    readonly body?: string | FormData | undefined;
    readonly signal?: AbortSignal | undefined;
    readonly redirect?: RequestInit['redirect'] | undefined;
  },
) => Promise<Response>;

export interface TiveClock {
  now(): number;
  sleep(ms: number, signal?: AbortSignal): Promise<void>;
}

export const systemClock: TiveClock = {
  now: () => Date.now(),
  sleep: (ms, signal) => sleepTimer(ms, undefined, signal === undefined ? undefined : { signal }),
};

/** `fetch` nativo de Node 26 (sin dependencias HTTP externas). */
export const defaultFetch: FetchFn = (url, init) => globalThis.fetch(url, init);

/** Deja de esperar una operación sin cancelar trabajo compartido, como renovar el token. */
export async function withAbort<T>(signal: AbortSignal | undefined, work: () => Promise<T>): Promise<T> {
  if (signal === undefined) return work();
  signal.throwIfAborted();
  let onAbort: (() => void) | undefined;
  const aborted = new Promise<never>((_, reject) => {
    onAbort = () => reject(signal.reason);
    signal.addEventListener('abort', onAbort, { once: true });
  });
  try {
    return await Promise.race([aborted, work()]);
  } finally {
    if (onAbort !== undefined) signal.removeEventListener('abort', onAbort);
  }
}
