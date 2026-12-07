/** Entrega recibida: identidad local asignada al bytes originales (diseño § Persistencia primero). */
export interface ReceivedDelivery {
  /** UUID generado por la API al recibir la solicitud (`crypto.randomUUID()`). */
  readonly receiptId: string;
  /** Instante de recepción tomado por el borde HTTP. */
  readonly receivedAt: Date;
  /** Cuerpo original íntegro, sin convertir. */
  readonly rawBody: Uint8Array;
}

export type SaveOutcome = 'stored' | 'spooled';
