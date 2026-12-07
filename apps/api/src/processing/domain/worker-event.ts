/** Fila reclamada de `tive_events_raw` tal como la deja #3 (contrato de #2). */
export interface RawEvent {
  readonly id: number;
  readonly receiptId: string;
  readonly receivedAt: Date;
  readonly source: string;
  readonly payload: unknown;
  readonly attempts: number;
}
