import type { PublicWebhookView } from '@/gap-detection/domain/gap-types.ts';

export interface WebhookStatusDto {
  readonly status: PublicWebhookView['status'];
  readonly lastWebhookAt: string | null;
  readonly ageSeconds: number | null;
  readonly evaluatedAt: string;
  readonly silenceThresholdSeconds: number;
}

export interface WebhookStatusSource {
  peekPublicStatus(): Promise<PublicWebhookView | null>;
}

/**
 * Vista pública del webhook (R9): serializa la última evaluación del
 * detector sin identificadores ni detalles internos; `null` sin evaluación
 * previa para que la ruta responda 503.
 */
export class GetWebhookStatus {
  private readonly source: WebhookStatusSource;

  constructor(source: WebhookStatusSource) {
    this.source = source;
  }

  async execute(): Promise<WebhookStatusDto | null> {
    const view = await this.source.peekPublicStatus();
    if (view === null) return null;
    return {
      status: view.status,
      lastWebhookAt: view.lastWebhookAt?.toISOString() ?? null,
      ageSeconds: view.ageSeconds,
      evaluatedAt: view.evaluatedAt.toISOString(),
      silenceThresholdSeconds: view.silenceThresholdSeconds,
    };
  }
}
