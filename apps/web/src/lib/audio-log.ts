import type { AlertSeverity } from './types.ts';
import type { AudioChannel, ChannelResult, CycleOutcome } from './audio-engine.ts';
import type { PolicyNote } from './audio-policy.ts';

/** Tope de conservación de la bitácora de pestaña (pregunta 4: 100). */
export const AUDIO_LOG_LIMIT = 100;

export const AUDIO_LOG_STORAGE_KEY = 'tive-audio-log';

export interface LogAviso {
  readonly incidentId: string;
  readonly severity: AlertSeverity | null;
  readonly alertTypeLabel: string | null;
  readonly deviceId: string;
}

export interface StoredLogEntry extends LogAviso {
  readonly kind: 'announced' | 'info';
  /** Instante de emisión como UTC (la vista lo muestra en `America/Mexico_City`). */
  readonly at: string;
  readonly channels: ReadonlyArray<{ channel: AudioChannel; result: ChannelResult | null }>;
  readonly outcome: CycleOutcome | 'pending' | null;
  readonly note: PolicyNote | null;
}

/** Entrada informativa local (R14): se identifica y no cuenta como aviso emitido. */
export const RECOVERED_LOG_TEXT = 'Recuperada por conciliación · sin audio';
export const GAP_LOG_TEXT = 'Alta durante desconexión · sin audio';
export const NO_SEVERITY_LOG_TEXT = 'Sin severidad confirmada · sin audio';

const isEntry = (value: unknown): value is StoredLogEntry => {
  if (typeof value !== 'object' || value === null) return false;
  const record = value as Record<string, unknown>;
  return (
    (record['kind'] === 'announced' || record['kind'] === 'info') &&
    typeof record['incidentId'] === 'string' &&
    typeof record['at'] === 'string'
  );
};

/**
 * Bitácora de la pestaña (R11): una entrada por aviso iniciado, resultado
 * por canal al terminar e informativas separadas. Vive en `sessionStorage`
 * (sobrevive a recargar sin repetir audio, se borra al cerrar la pestaña);
 * si el almacenamiento falla, opera en memoria durante la visita.
 */
export class AudioLog {
  private readonly storage: Pick<Storage, 'getItem' | 'setItem'> | null;
  private readonly now: () => Date;
  private memory: StoredLogEntry[] = [];

  constructor(storage: Pick<Storage, 'getItem' | 'setItem'> | null, now: () => Date = () => new Date()) {
    this.storage = storage;
    this.now = now;
  }

  list(): StoredLogEntry[] {
    if (this.storage !== null) {
      try {
        const raw = this.storage.getItem(AUDIO_LOG_STORAGE_KEY);
        if (raw !== null) {
          const parsed: unknown = JSON.parse(raw);
          if (Array.isArray(parsed)) return parsed.filter(isEntry);
        }
      } catch {
        // Almacenamiento ilegible: se sigue en memoria.
      }
    }
    return [...this.memory];
  }

  private persist(entries: StoredLogEntry[]): void {
    this.memory = [...entries];
    if (this.storage === null) return;
    try {
      this.storage.setItem(AUDIO_LOG_STORAGE_KEY, JSON.stringify(entries));
    } catch {
      // Sin almacenamiento la visita sigue operando en memoria.
    }
  }

  private push(entry: StoredLogEntry): void {
    const next = [...this.list(), entry];
    while (next.length > AUDIO_LOG_LIMIT) next.shift();
    this.persist(next);
  }

  /** Un canal comenzó: crea la única entrada del aviso. */
  beginAviso(aviso: LogAviso): void {
    const entry: StoredLogEntry = {
      ...aviso,
      kind: 'announced',
      at: this.now().toISOString(),
      channels: [],
      outcome: 'pending',
      note: null,
    };
    this.push(entry);
  }

  /** Fin del ciclo: actualiza canales y resultado de la entrada pendiente. */
  finishAviso(
    incidentId: string,
    outcome: CycleOutcome,
    channels: ReadonlyArray<{ channel: AudioChannel; result: ChannelResult | null }>,
  ): void {
    const entries = this.list();
    const index = entries.findIndex(
      (entry) => entry.kind === 'announced' && entry.incidentId === incidentId && entry.outcome === 'pending',
    );
    if (index === -1) return;
    const current = entries[index] as StoredLogEntry;
    entries[index] = { ...current, channels: [...channels], outcome };
    this.persist(entries.slice(-AUDIO_LOG_LIMIT));
  }

  /** Entrada informativa local sin audio (R14 y huecos de R3). */
  addInfo(aviso: LogAviso, note: PolicyNote): void {
    this.push({
      ...aviso,
      kind: 'info',
      at: this.now().toISOString(),
      channels: [],
      outcome: null,
      note,
    });
  }
}
