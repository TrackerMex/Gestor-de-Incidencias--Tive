import type { Permission, UserRole } from '@/auth/domain/auth-types.ts';
import { ROLE_PERMISSIONS } from '@/auth/domain/auth-types.ts';

/**
 * `true` si el rol vigente incluye el permiso (matriz H1/H2 de R5).
 * `null` (sin sesión) nunca tiene permisos.
 */
export function hasPermission(role: UserRole | null, permission: Permission): boolean {
  if (role === null) return false;
  return ROLE_PERMISSIONS[role].includes(permission);
}
