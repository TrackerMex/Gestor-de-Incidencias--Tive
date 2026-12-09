import type { AnalyticsRepository } from '@/analytics/domain/analytics-repository.ts';
import type { AnalyticsSummary } from '@/analytics/domain/analytics-types.ts';
import { InvalidAnalyticsInputError } from '@/analytics/domain/analytics-errors.ts';
import { resolveAnalyticsRange } from '@/analytics/domain/analytics-period.ts';

export interface GetAnalyticsInput {
  readonly period?: string;
  readonly from?: string;
  readonly to?: string;
  readonly now?: Date;
  readonly repeatThreshold: number;
}

/** Analítica pública del periodo (R1): valida, resuelve el rango MX y delega. */
export class GetAnalytics {
  private readonly repository: AnalyticsRepository;

  constructor(repository: AnalyticsRepository) {
    this.repository = repository;
  }

  async execute(input: GetAnalyticsInput): Promise<AnalyticsSummary> {
    const range = resolveAnalyticsRange({
      period: input.period,
      from: input.from,
      to: input.to,
      now: input.now ?? new Date(),
    });
    if (!Number.isInteger(input.repeatThreshold) || input.repeatThreshold < 2) {
      throw new InvalidAnalyticsInputError('umbral inválido');
    }
    return this.repository.getSummary({
      from: range.from,
      to: range.to,
      period: range.period,
      now: input.now ?? new Date(),
      repeatThreshold: input.repeatThreshold,
    });
  }
}
