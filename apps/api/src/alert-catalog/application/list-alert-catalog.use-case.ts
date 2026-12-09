import type { AlertCatalogEntry, AlertCatalogRepository } from '@/alert-catalog/domain/alert-catalog-ports.ts';

/** Lista pública del catálogo ordenada por `alert_type` (R5). */
export class ListAlertCatalog {
  private readonly catalog: AlertCatalogRepository;

  constructor(catalog: AlertCatalogRepository) {
    this.catalog = catalog;
  }

  async execute(): Promise<AlertCatalogEntry[]> {
    const entries = await this.catalog.list();
    return [...entries].sort((a, b) => (a.alertType < b.alertType ? -1 : a.alertType > b.alertType ? 1 : 0));
  }
}
