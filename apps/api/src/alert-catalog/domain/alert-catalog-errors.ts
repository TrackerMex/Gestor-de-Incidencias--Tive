/** Errores del módulo alert-catalog. El borde HTTP los traduce a códigos sin detalles. */
export class InvalidCatalogEntryError extends Error {
  override name = 'InvalidCatalogEntryError';
}

export class DuplicateCatalogEntryError extends Error {
  override name = 'DuplicateCatalogEntryError';
}
