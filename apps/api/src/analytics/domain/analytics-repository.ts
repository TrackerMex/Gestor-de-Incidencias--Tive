import type { AnalyticsRange, AnalyticsSummary } from './analytics-types.ts';

/** Puerto de analítica agregada (lo implementa `infrastructure` con SQL). */
export interface AnalyticsRepository {
  getSummary(input: {
    from: Date;
    to: Date;
    period: AnalyticsRange['period'];
    now: Date;
    repeatThreshold: number;
  }): Promise<AnalyticsSummary>;
}
