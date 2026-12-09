import type { ArrivalPage, DashboardReader } from '@/dashboard/domain/dashboard-ports.ts';
import { DashboardNotFoundError, InvalidDashboardInputError } from '@/dashboard/domain/dashboard-errors.ts';

/** Lectura incremental de altas para avisos (#13, R2): valida el cursor opaco. */
export class ListIncidentArrivals {
  private readonly reader: DashboardReader;

  constructor(reader: DashboardReader) {
    this.reader = reader;
  }

  async execute(input: { after?: string | null }): Promise<ArrivalPage> {
    const after = input.after ?? null;
    if (after !== null && !/^\d+$/.test(after)) {
      throw new InvalidDashboardInputError('cursor inválido');
    }
    try {
      return await this.reader.listArrivals(after);
    } catch (error) {
      if (error instanceof InvalidDashboardInputError) throw error;
      if (error instanceof DashboardNotFoundError) throw error;
      throw new Error('lectura de altas indisponible');
    }
  }
}
