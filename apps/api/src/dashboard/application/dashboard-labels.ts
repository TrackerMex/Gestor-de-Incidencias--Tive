import type { IncidentStatus } from '@/dashboard/domain/dashboard-types.ts';

/**
 * Etiqueta de lista (R7): `open` con cierre de condición muestra
 * «Abierta · condición cerrada» y sigue en el filtro de abiertas.
 */
export function statusLabel(input: { status: IncidentStatus; closedAt: string | null }): string {
  if (input.status === 'open') return input.closedAt === null ? 'Abierta' : 'Abierta · condición cerrada';
  if (input.status === 'in_progress') return 'En progreso';
  return 'Resuelta';
}
