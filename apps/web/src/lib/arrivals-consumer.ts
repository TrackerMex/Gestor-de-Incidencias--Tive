import type { IncidentArrival } from './types.ts';

/** Página incremental del feed público de altas. */
export interface ArrivalFeedPage {
  readonly items: readonly IncidentArrival[];
  readonly nextCursor: string;
  readonly hasMore: boolean;
}

/** Fuente de altas: línea base y páginas ordenadas por `seq`. */
export interface ArrivalFeed {
  fetchBaseline(): Promise<string>;
  fetchPage(after: string): Promise<ArrivalFeedPage>;
}

export interface ArrivalConsumerEvents {
  /** Alta nueva no vista: `gap` indica intervalo de desconexión (sin audio). */
  onNew(arrival: IncidentArrival, gap: boolean): void;
  onError(error: unknown): void;
}

const compareSeq = (a: string, b: string): number => {
  if (a.length !== b.length) return a.length < b.length ? -1 : 1;
  if (a === b) return 0;
  return a < b ? -1 : 1;
};

/**
 * Consumidor incremental de altas (R3): fija la línea base sin anunciar,
 * avanza el cursor por página, deduplica por UUID, deja lectura pendiente
 * ante señales concurrentes y conserva el cursor si una página falla.
 * En reconexión adopta la base como límite: lo previo va sin audio.
 */
export class ArrivalConsumer {
  private readonly feed: ArrivalFeed;
  private readonly events: ArrivalConsumerEvents;
  private baseline: string | null = null;
  private cursor: string | null = null;
  private readonly seen = new Set<string>();
  private fetching = false;
  private pending = false;

  constructor(feed: ArrivalFeed, events: ArrivalConsumerEvents) {
    this.feed = feed;
    this.events = events;
  }

  /** Cursor procesado (para reintentos puntuales de R4). */
  getCursor(): string | null {
    return this.cursor;
  }

  /** Primer `ready`: solo fija la línea base, sin anunciar el histórico. */
  async ready(): Promise<void> {
    if (this.baseline !== null) return;
    try {
      const base = await this.feed.fetchBaseline();
      this.baseline = base;
      if (this.cursor === null) this.cursor = base;
    } catch (error) {
      this.events.onError(error);
    }
  }

  /** Reconexión SSE: límite en la base actual y continúa desde el último cursor. */
  async reconnect(): Promise<void> {
    let limit: string;
    try {
      limit = await this.feed.fetchBaseline();
    } catch (error) {
      this.events.onError(error);
      return;
    }
    await this.drain(limit);
  }

  /** Nueva señal `invalidate`: lee lo posterior al cursor (o lo deja pendiente). */
  async invalidate(): Promise<void> {
    if (this.fetching) {
      this.pending = true;
      return;
    }
    await this.drain(null);
    while (this.pending) {
      this.pending = false;
      await this.drain(null);
    }
  }

  private async drain(gapLimit: string | null): Promise<void> {
    if (this.baseline === null) {
      await this.ready();
      if (this.baseline === null) return;
    }
    this.fetching = true;
    try {
      let after = this.cursor as string;
      for (;;) {
        let page: ArrivalFeedPage;
        try {
          page = await this.feed.fetchPage(after);
        } catch (error) {
          this.events.onError(error);
          return;
        }
        for (const arrival of page.items) {
          if (this.seen.has(arrival.incidentId)) continue;
          this.seen.add(arrival.incidentId);
          const gap = gapLimit !== null && compareSeq(arrival.seq, gapLimit) <= 0;
          this.events.onNew(arrival, gap);
        }
        after = page.nextCursor;
        this.cursor = after;
        if (!page.hasMore) return;
      }
    } finally {
      this.fetching = false;
    }
  }
}
