/** Roles del tablero (tabla `users.role`, CHECK `admin|monitorista`). */
export type UserRole = 'admin' | 'monitorista';

/** Permisos que gating `requirePermission` (decisión humana H1/H2). */
export type Permission =
  | 'tive:alert:write'
  | 'tive:read'
  | 'tive:sync:run'
  | 'users:manage'
  | 'catalog:manage'
  | 'incidents:export'
  | 'audit:read';

/**
 * Matriz de permisos aprobada (H1, H2 en `requirements.md`):
 * sin sesión solo lectura; `monitorista` opera alertas, consulta Tive y exporta a Excel;
 * `admin` añade conciliación, gestión de usuarios y catálogo de severidad (R10 de #12)
 * y también exporta a Excel (R10 de #14).
 */
export const ROLE_PERMISSIONS: Record<UserRole, readonly Permission[]> = {
  monitorista: ['tive:alert:write', 'tive:read', 'incidents:export'],
  admin: [
    'tive:alert:write',
    'tive:read',
    'tive:sync:run',
    'users:manage',
    'catalog:manage',
    'incidents:export',
    'audit:read',
  ],
};

/** Usuario sin secretos (lo que viaja en respuestas y en la sesión). */
export interface AuthUser {
  readonly id: string;
  readonly email: string;
  readonly role: UserRole;
}

/** Actor autenticado disponible en `c.get('authActor')` para auditar quién hizo qué (R6). */
export interface AuthActor {
  readonly userId: string;
  readonly role: UserRole;
}
