import type { Permission, UserRole } from '../domain/auth-types.ts';
import { ROLE_PERMISSIONS } from '../domain/auth-types.ts';

/** `true` si el rol vigente incluye el permiso (matriz H1/H2 de R5). */
export function hasPermission(role: UserRole, permission: Permission): boolean {
  return ROLE_PERMISSIONS[role].includes(permission);
}
