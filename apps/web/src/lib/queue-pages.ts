/** Cursores de las páginas visitadas, desde la primera (null) hasta la visible.
 * Se calcula una pila nueva y se publica solo al confirmar la respuesta. */
export type QueuePages = readonly (string | null)[];
export type Direction = 'prev' | 'next';

export function adjacentPage(pages: QueuePages, direction: Direction, nextCursor: string | null): QueuePages | null {
  if (direction === 'prev') return pages.length > 1 ? pages.slice(0, -1) : null;
  return nextCursor === null ? null : [...pages, nextCursor];
}

export function recoverPage(pages: QueuePages, cause: 'empty' | 'rejected'): QueuePages | null {
  if (pages.length <= 1) return null;
  return cause === 'rejected' ? [null] : pages.slice(0, -1);
}
