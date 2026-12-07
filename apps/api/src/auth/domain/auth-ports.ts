import type { AuthUser, Permission, UserRole } from './auth-types.ts';

/** Registro interno con hash (nunca sale del borde de persistencia). */
export interface StoredUser extends AuthUser {
  readonly passwordHash: string;
  readonly createdAt: Date;
  readonly lastLoginAt: Date | null;
}

/** Puertos de persistencia e identidad (los implementa `infrastructure`). */
export interface UserRepository {
  findByEmail(emailLower: string): Promise<StoredUser | null>;
  findById(id: string): Promise<StoredUser | null>;
  list(): Promise<StoredUser[]>;
  create(input: { email: string; passwordHash: string; role: UserRole }): Promise<StoredUser>;
  updateRole(id: string, role: UserRole): Promise<StoredUser | null>;
  touchLastLogin(id: string, at: Date): Promise<void>;
}

export interface PasswordHasher {
  hash(password: string): Promise<string>;
  verify(password: string, hash: string): Promise<boolean>;
}

export interface IssuedSession {
  readonly token: string;
  readonly maxAgeSeconds: number;
}

export interface SessionClaims {
  readonly sub: string;
  readonly role: UserRole;
}

/** Emisión y verificación de la cookie de sesión firmada. */
export interface SessionService {
  issue(user: AuthUser): IssuedSession;
  verify(token: string): SessionClaims | null;
}

export interface AuditEntry {
  readonly actorUserId: string;
  readonly action: string;
  readonly targetId?: string | null;
  readonly detail?: unknown;
}

/** Auditoría persistente de acciones administrativas (H3). */
export interface AuditLogger {
  log(entry: AuditEntry): Promise<void>;
}
